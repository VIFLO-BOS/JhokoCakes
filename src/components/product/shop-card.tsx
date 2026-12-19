import { ShoppingBag, Star } from "lucide-react";
import Link from "next/link";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { ProductCardData } from "@/modules/catalog/types";
import { MediaImg } from "@/components/brand/media-image";
import { AddToCartIcon, WishlistHeart } from "@/components/product/card-actions";
import { cartCircle } from "@/components/product/card-styles";

/**
 * The storefront product card, used on every page that lists products: a tall photo with a heart
 * and a badge, then the category, name, stars, and a ruled line with the price and a round
 * black-and-gold cart button. The photo carries the card: there is no box around it.
 *
 * The cart button adds the product straight to the cart when it has a single configuration;
 * otherwise it opens the product page to choose. Stars appear only once the product has
 * approved reviews.
 */

/** Suits the standard grids: 1 column, 2 from 480px, 4 from 1024px (3 beside a sidebar). */
export const CARD_SIZES = "(min-width: 1400px) 300px, (min-width: 1024px) 23vw, (min-width: 480px) 46vw, 94vw";

function badgeFor(product: ProductCardData): string | null {
  if (product.soldOut) return "Sold out";
  if (product.availabilityMode === "unavailable") return "Unavailable";
  if (product.badges.bestseller) return "Best seller";
  if (product.badges.isNew) return "New";
  if (product.badges.limited) return "Limited";
  return null;
}

export function priceText(product: Pick<ProductCardData, "minPrice" | "maxPrice">): string {
  return product.minPrice === product.maxPrice ? formatMoney(product.minPrice) : `From ${formatMoney(product.minPrice)}`;
}

type Props = {
  product: ProductCardData;
  sizes?: string;
  /** Load the image eagerly. Use for the first row above the fold only. */
  priority?: boolean;
  /** Heading level for the product name, to fit the surrounding outline. */
  headingLevel?: "h2" | "h3" | "h4";
  className?: string;
};

export function ShopCard({ product, sizes = CARD_SIZES, priority = false, headingLevel: Heading = "h3", className }: Props) {
  const href = `/product/${product.slug}`;
  const badge = badgeFor(product);
  const unavailable = product.soldOut || product.availabilityMode === "unavailable";
  const image = product.images[0];

  return (
    <article
      className={cn(
        "group/card flex h-full flex-col",
        className,
      )}
    >
      <div className="relative aspect-[5/4] overflow-hidden rounded-2xl bg-gold-tint xs:aspect-[4/5]">
        <Link href={href} tabIndex={-1} aria-hidden className="absolute inset-0">
          {image ? <MediaImg image={image} fill sizes={sizes} priority={priority} alt="" className="transition-transform duration-700 ease-[var(--ease-expo)] group-hover/card:scale-[1.04]" /> : null}
        </Link>
        {badge ? (
          <span className={cn("pointer-events-none absolute left-3 top-3 rounded-full px-3 py-1.5 text-[0.625rem] font-medium uppercase leading-none tracking-[0.18em]", unavailable ? "bg-white text-ink" : "bg-deep text-champagne")}>
            {badge}
          </span>
        ) : null}
        <WishlistHeart productId={product.id} name={product.name} className="absolute right-1 top-1" />
      </div>

      <div className="flex flex-1 flex-col gap-1.5 px-0.5 pt-4">
        <p className="truncate text-[0.625rem] font-medium uppercase tracking-[0.2em] text-ink-soft">{product.categoryName}</p>
        <Heading className="line-clamp-2 text-base font-medium leading-snug tracking-[-0.01em] text-ink">
          <Link href={href} className="rounded-sm underline-offset-4 outline-offset-4 decoration-champagne decoration-1 hover:underline">
            {product.name}
          </Link>
        </Heading>
        {product.rating.count > 0 ? (
          <p className="flex items-center gap-1.5 text-xs text-ink-soft">
            <span role="img" aria-label={`${product.rating.average.toFixed(1)} out of 5 stars`} className="inline-flex gap-0.5 text-star">
              {Array.from({ length: 5 }, (_, index) => (
                <Star key={index} aria-hidden className={cn("size-3.5", index < Math.round(product.rating.average) ? "fill-current" : "opacity-30")} />
              ))}
            </span>
            ({product.rating.count.toLocaleString("en-NG")})
          </p>
        ) : null}
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3">
          <p className="price-figures min-w-0 break-anywhere text-[0.9375rem] text-ink">{priceText(product)}</p>
          {product.quoteOnly ? (
            <Link href={`/custom-order?product=${product.slug}`} aria-label={`Request a quote for ${product.name}`} className={cartCircle}>
              <ShoppingBag aria-hidden className="size-[1.125rem]" strokeWidth={1.75} />
            </Link>
          ) : !unavailable && product.quickAdd && product.defaultVariantId ? (
            <AddToCartIcon productId={product.id} variantId={product.defaultVariantId} name={product.name} />
          ) : (
            <Link href={href} aria-label={unavailable ? `View ${product.name}` : `Choose options for ${product.name}`} className={cn(cartCircle, unavailable && "bg-ink/60 text-white hover:bg-ink hover:text-white")}>
              <ShoppingBag aria-hidden className="size-[1.125rem]" strokeWidth={1.75} />
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

/** The small "trending" tile: photo, name and price. */
export function MiniCard({ product, sizes }: { product: ProductCardData; sizes: string }) {
  const image = product.images[0];
  return (
    <Link href={`/product/${product.slug}`} className="group/mini flex flex-col gap-2.5 rounded-2xl outline-offset-4">
      <span className="relative block aspect-square overflow-hidden rounded-2xl bg-gold-tint">
        {image ? <MediaImg image={image} fill sizes={sizes} alt="" className="transition-transform duration-700 ease-[var(--ease-expo)] group-hover/mini:scale-[1.05]" /> : null}
      </span>
      <span className="mt-1 line-clamp-2 text-sm font-medium leading-snug text-ink decoration-champagne decoration-1 underline-offset-4 group-hover/mini:underline">{product.name}</span>
      <span className="price-figures -mt-1 text-[0.8125rem] text-ink-soft">{priceText(product)}</span>
    </Link>
  );
}
