import Link from "next/link";
import { cn } from "@/lib/utils";
import type { ProductCardData } from "@/modules/catalog/types";
import { ArrowLink } from "@/components/brand/arrow-button";
import { CategoryGlyph } from "@/components/brand/logo";
import { PricePill } from "@/components/brand/price-pill";
import { CardCarousel } from "@/components/product/card-carousel";
import { QuickAddButton } from "@/components/product/quick-add-button";

/**
 * The product card (ARCHITECTURE §2.3), built to the supplied reference:
 * rounded white container, large rounded image with a badge inside it and a category mark,
 * carousel dots, title, tagline, two-line description, price pill, and a dark pill action
 * with an arrow.
 *
 * The card responds to its own width (container queries), not the screen's: below 21rem
 * the price and the action stack, each full width, so it works in a 226px column as well as
 * a three-across desktop row.
 */

type Props = {
  product: ProductCardData;
  /** `sizes` for the image. Default suits the standard grid: 1 column, 2 from 480px, 3 from 1024px. */
  sizes?: string;
  /** Load the image eagerly. Use for the first row above the fold only. */
  priority?: boolean;
  /** Heading level for the product name, to fit the surrounding outline. */
  headingLevel?: "h2" | "h3" | "h4";
  className?: string;
};

const DEFAULT_SIZES = "(min-width: 1400px) 400px, (min-width: 1024px) 31vw, (min-width: 480px) 46vw, 94vw";

function badgeFor(product: ProductCardData): { label: string; tone: "dark" | "light" } | null {
  if (product.soldOut) return { label: "Sold out", tone: "dark" };
  if (product.availabilityMode === "unavailable") return { label: "Unavailable", tone: "dark" };
  if (product.badges.bestseller) return { label: "Bestseller", tone: "light" };
  if (product.badges.isNew) return { label: "New", tone: "light" };
  if (product.badges.limited) return { label: "Limited", tone: "light" };
  return null;
}

export function ProductCard({ product, sizes = DEFAULT_SIZES, priority = false, headingLevel: Heading = "h3", className }: Props) {
  const href = `/product/${product.slug}`;
  const badge = badgeFor(product);
  const unavailable = product.soldOut || product.availabilityMode === "unavailable";
  const actionClass = "w-full @[21rem]/card:w-auto";

  return (
    <article className={cn("group/card @container/card flex h-full flex-col rounded-card bg-white p-2 shadow-card", className)}>
      <div className="relative aspect-square overflow-hidden rounded-media bg-blush">
        <CardCarousel images={product.images} href={href} name={product.name} sizes={sizes} priority={priority} />

        {badge ? (
          <span
            className={cn(
              "pointer-events-none absolute left-3 top-3 rounded-full px-3 py-1.5 text-xs font-medium backdrop-blur-sm",
              badge.tone === "dark" ? "bg-deep/85 text-ivory" : "bg-deep/45 text-white",
            )}
          >
            {badge.label}
          </span>
        ) : null}

        <span className="pointer-events-none absolute right-3 top-3 grid size-10 place-items-center rounded-full bg-ivory text-espresso shadow-card" title={product.categoryName}>
          <CategoryGlyph type={product.type} />
          <span className="sr-only">{product.categoryName}</span>
        </span>
      </div>

      <div className="flex flex-1 flex-col px-2.5 pb-2 pt-4">
        <Heading className="text-title text-espresso">
          <Link href={href} className="rounded-sm outline-offset-4 hover:underline hover:decoration-champagne hover:decoration-2 hover:underline-offset-4">
            {product.name}
          </Link>
        </Heading>
        {product.tagline ? <p className="mt-1 line-clamp-1 text-[0.9375rem] font-medium text-cocoa">{product.tagline}</p> : null}
        {product.shortDescription ? <p className="mt-1.5 line-clamp-2 text-sm leading-snug text-muted">{product.shortDescription}</p> : null}

        <div className="mt-auto flex flex-col gap-2.5 pt-5 @[21rem]/card:flex-row @[21rem]/card:items-center @[21rem]/card:justify-between">
          <PricePill minPrice={product.minPrice} maxPrice={product.maxPrice} className="self-start" />
          {product.quoteOnly ? (
            <ArrowLink href={`/custom-order?product=${product.slug}`} className={actionClass}>
              Request quote
            </ArrowLink>
          ) : unavailable ? (
            <ArrowLink href={href} tone="outline" className={actionClass}>
              View details
            </ArrowLink>
          ) : product.quickAdd && product.defaultVariantId ? (
            <QuickAddButton productId={product.id} variantId={product.defaultVariantId} name={product.name} className={actionClass} />
          ) : (
            <ArrowLink href={href} aria-label={`Customise ${product.name}`} className={actionClass}>
              Customise
            </ArrowLink>
          )}
        </div>
      </div>
    </article>
  );
}

/**
 * The standard responsive grid for product cards: 1 column, 2 from 480px, 3 from 1024px.
 * Three across is the maximum so cards keep the generous proportions of the design reference.
 * `dense` is for grids beside a sidebar: 2 columns until 1280px.
 */
export function ProductGrid({ children, className, dense = false }: { children: React.ReactNode; className?: string; dense?: boolean }) {
  return (
    <div className={cn("grid grid-cols-1 gap-4 xs:grid-cols-2 sm:gap-5", dense ? "xl:grid-cols-3" : "lg:grid-cols-3", className)}>
      {children}
    </div>
  );
}

/** Placeholder shown while a grid of cards loads. Matches the card's shape so nothing jumps. */
export function ProductCardSkeleton() {
  return (
    <div className="flex flex-col rounded-card bg-white p-2 shadow-card" aria-hidden>
      <div className="aspect-square animate-pulse rounded-media bg-blush-soft" />
      <div className="space-y-2.5 px-2.5 pb-2 pt-4">
        <div className="h-5 w-3/4 animate-pulse rounded-full bg-ivory-deep" />
        <div className="h-4 w-1/2 animate-pulse rounded-full bg-ivory-deep" />
        <div className="h-4 w-full animate-pulse rounded-full bg-ivory-deep" />
        <div className="flex items-center justify-between pt-3">
          <div className="h-10 w-24 animate-pulse rounded-full bg-blush-soft" />
          <div className="h-11 w-32 animate-pulse rounded-full bg-ivory-deep" />
        </div>
      </div>
    </div>
  );
}
