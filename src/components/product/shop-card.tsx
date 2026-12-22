import { Star } from "lucide-react";
import Link from "next/link";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { ProductCardData } from "@/modules/catalog/types";
import { MediaImg } from "@/components/brand/media-image";
import { ArrowDisc } from "@/components/noir/pill-button";
import { GoldDot } from "@/components/noir/surface";
import { AddToCartIcon, WishlistHeart } from "@/components/product/card-actions";
import { cartTarget } from "@/components/product/card-styles";

/**
 * The storefront product card, used on every page that lists products. It is the dark card of the
 * rest of the site: a raised fill, a hairline, a photograph framed inside it, a faint glow at the
 * foot that brightens when the card is pointed at.
 *
 * It has two sizes, chosen by the caller with `size`:
 * - "compact" (the default), the card of the shop grids: a narrow mat, the photograph, the
 *   category, the name, a rule, the price and the cart control;
 * - "large", the card of the home page's best sellers row: padding, the photograph as a framed
 *   panel, a large name, the short description, then the same rule, price and cart control.
 *
 * The size is a prop and not a width rule because the two overlap: the home row gives a large card
 * anything from 226px (a 250px phone) to 431px, and a shop grid gives a compact card 212px to 473px.
 * Inside a size the card still fits itself to its own width with container queries. The large card
 * has the home page's full measures from 400px and eases its padding and name below that.
 *
 * The name is the link, stretched over the whole card, so the card is one tab stop for "open the
 * product". The heart and the cart control sit above it. Tab order is name, heart, cart.
 *
 * The cart control is a gold bag when the product can be added as it is, and an arrow when the
 * customer has to choose options, ask for a quote, or the product cannot be ordered right now.
 * Stars appear only once the product has approved reviews.
 *
 * Every colour here is a fixed dark-palette name, so the card looks the same on a light page.
 */

/** Suits the standard grids: 1 column, 2 from 480px, 4 from 1024px (3 beside a sidebar). */
export const CARD_SIZES = "(min-width: 1400px) 300px, (min-width: 1024px) 23vw, (min-width: 480px) 46vw, 94vw";

export type ProductCardSize = "compact" | "large";

/**
 * The large card's padding: 12px in the narrowest columns, 16px from 280px (the template's phone
 * card is 350px wide with 16px), then growing with the card to 32px at 430px (its desktop card).
 */
export const LARGE_CARD_PAD = "[--card-pad:0.75rem] p-[var(--card-pad)] @[17.5rem]/card:[--card-pad:clamp(1rem,calc(20cqw_-_3.375rem),2rem)]";

/** The large card's name: 28px from 350px wide, as the template's card title is, easing to 22px in a narrower column. */
export const LARGE_CARD_NAME = "text-[length:clamp(1.375rem,8cqw,1.75rem)] leading-[1.1]";

function badgeFor(product: ProductCardData): string | null {
  if (product.soldOut) return "Sold out";
  if (product.availabilityMode === "unavailable") return "Unavailable";
  if (product.badges.bestseller) return "Best seller";
  if (product.badges.isNew) return "New";
  if (product.badges.limited) return "Limited";
  return null;
}

type Props = {
  product: ProductCardData;
  /** "compact" for grids of products (the default); "large" for a feature row such as the home page's best sellers. */
  size?: ProductCardSize;
  sizes?: string;
  /** Load the image eagerly. Use for the first row above the fold only. */
  priority?: boolean;
  /** Heading level for the product name, to fit the surrounding outline. */
  headingLevel?: "h2" | "h3" | "h4";
  className?: string;
};

export function ShopCard({ product, size = "compact", sizes = CARD_SIZES, priority = false, headingLevel: Heading = "h3", className }: Props) {
  const href = `/product/${product.slug}`;
  const badge = badgeFor(product);
  const unavailable = product.soldOut || product.availabilityMode === "unavailable";
  const image = product.images[0];
  const ranged = product.minPrice !== product.maxPrice;
  const large = size === "large";
  const description = large ? product.shortDescription.trim() : "";

  return (
    // The article only measures the width; the shell inside it is the card that is seen.
    <article className={cn("@container/card flex h-full min-w-0 flex-col", className)}>
      <div
        data-arrow-host
        className={cn(
          "group/card card-noir glow-foot flex flex-1 flex-col border-hair-12 transition-[border-color] duration-200 [--glow-o:0.4] hover:border-hair-gold hover:[--glow-o:1] has-[:focus-visible]:border-hair-gold has-[:focus-visible]:[--glow-o:1]",
          large ? LARGE_CARD_PAD : "p-2",
        )}
      >
        {/* The photograph, 3:2 at every size. Its ::after is an inset hairline, so a pale photograph keeps a crisp edge. */}
        <div
          className={cn(
            "relative isolate aspect-[3/2] overflow-hidden bg-noir-sunken after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)]",
            large ? "rounded-xl" : "rounded-lg",
          )}
        >
          {image ? (
            <MediaImg
              image={image}
              fill
              sizes={sizes}
              priority={priority}
              alt=""
              className={cn(
                "transition-transform duration-[600ms] ease-[var(--ease-soft)] motion-safe:group-hover/card:scale-[1.03] motion-safe:group-has-[:focus-visible]/card:scale-[1.03]",
                unavailable && "brightness-[0.72] grayscale-[0.6]",
              )}
            />
          ) : null}
          {/* A shade at the foot seats a pale photograph in the dark frame. It eases off when the card is lit. */}
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgb(10_7_3/0)_60%,rgb(10_7_3/0.32)_100%)] transition-opacity duration-300 group-hover/card:opacity-50 group-has-[:focus-visible]/card:opacity-50"
          />
          {badge ? (
            <span
              className={cn(
                "pointer-events-none absolute top-3.5 left-2.5 inline-flex h-6 max-w-[calc(100%-3.75rem)] items-center gap-1.5 rounded-full border bg-noir/80 px-2.5 text-sm leading-[1.3] font-medium tracking-normal",
                large && "@[25rem]/card:top-5 @[25rem]/card:left-4 @[25rem]/card:max-w-[calc(100%-5rem)]",
                unavailable ? "border-white/25 text-fg-80" : "border-hair-gold text-gold-light",
              )}
            >
              {unavailable ? null : <GoldDot />}
              <span className="truncate">{badge}</span>
            </span>
          ) : null}
        </div>

        <div className={cn("flex flex-1 flex-col", large ? "pt-5 @[17.5rem]/card:pt-6 @[21.875rem]/card:pt-8" : "px-1 pt-3 pb-1 @[17.5rem]/card:px-2 @[17.5rem]/card:pt-4 @[17.5rem]/card:pb-2")}>
          {/* The template's large card has no line above its title, so the category shows in the compact card only. */}
          {large ? null : <p className="truncate text-sm leading-[1.3] tracking-[-0.02em] text-fg-60">{product.categoryName}</p>}

          {/* No height is reserved for a second line: what follows is pushed to the foot instead, so the rows of a grid still line up whether a name takes one line or two. */}
          <Heading
            className={cn(
              "line-clamp-2 font-display font-medium tracking-[-0.03em] break-anywhere text-fg",
              large ? cn(LARGE_CARD_NAME, "text-balance") : "mt-1 text-[1.0625rem] leading-[1.2] @[17.5rem]/card:text-[1.25rem]",
            )}
          >
            {/* The link's ::after covers the card. Its focus ring is drawn there too, around the whole card, in the page's own ring colour. */}
            <Link
              href={href}
              className="outline-none after:absolute after:-inset-px after:z-[1] after:rounded-2xl focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-champagne-ink"
            >
              {product.name}
            </Link>
          </Heading>

          {/* After the name in the page's order (so the keyboard reaches the name first), placed over the photograph's top right corner: its disc is 10px inside the photograph, 16px in the large card from 400px. */}
          <WishlistHeart
            productId={product.id}
            name={product.name}
            className={cn(
              "absolute z-[2]",
              large
                ? "top-[calc(var(--card-pad)+0.25rem)] right-[calc(var(--card-pad)+0.25rem)] @[25rem]/card:top-[calc(var(--card-pad)+0.625rem)] @[25rem]/card:right-[calc(var(--card-pad)+0.625rem)]"
                : "top-3 right-3",
            )}
          />

          {product.rating.count > 0 ? (
            <p className={cn("flex items-center gap-1.5 text-sm leading-none text-fg-60", large ? "mt-3" : "mt-1.5")}>
              <span role="img" aria-label={`${product.rating.average.toFixed(1)} out of 5 stars`} className="inline-flex gap-0.5 text-gold-bright">
                {Array.from({ length: 5 }, (_, index) => (
                  <Star key={index} aria-hidden className={cn("size-3.5", index < Math.round(product.rating.average) ? "fill-current" : "opacity-30")} />
                ))}
              </span>
              ({product.rating.count.toLocaleString("en-NG")})
            </p>
          ) : null}

          {/* Large card only: the short description, two lines at most (three in a column under 280px, where two would cut it short). It sits 24px under the name, or lower when a neighbour's name runs to two lines, so the descriptions of a row end level. */}
          {description ? (
            <div className="mt-auto pt-4 @[17.5rem]/card:pt-5 @[21.875rem]/card:pt-6">
              <p className="line-clamp-3 text-base leading-[1.4] tracking-[-0.02em] text-fg-60 @[17.5rem]/card:line-clamp-2">{description}</p>
            </div>
          ) : null}

          {/* In the large card the description above takes the spare height; without one, and in the compact card, this block does. */}
          <div className={cn(!description && "mt-auto", large ? "pt-4 @[17.5rem]/card:pt-5 @[21.875rem]/card:pt-6" : "pt-3 @[17.5rem]/card:pt-4")}>
            <span aria-hidden className="rule-fade-start block" />
            <div className={cn("flex justify-between", large ? "mt-4 items-center gap-3 @[21.875rem]/card:mt-5 @[21.875rem]/card:gap-4" : "mt-3 items-end gap-2")}>
              {/* "From" sits over the figure in the compact card and beside it in the large one (over it again when a long figure needs the room). */}
              <p className={cn("flex min-w-0", large ? "flex-row flex-wrap items-baseline gap-x-2" : "flex-col")}>
                {ranged ? <span className={cn("text-fg-60", large ? "text-base tracking-[-0.02em]" : "text-sm leading-[1.3] tracking-normal")}>From </span> : null}
                <span
                  className={cn(
                    "price-figures break-anywhere",
                    large ? "text-xl leading-[1.2] @[21.875rem]/card:text-2xl @[21.875rem]/card:leading-[1.2]" : "text-lg leading-[1.2] @[17.5rem]/card:text-xl @[17.5rem]/card:leading-[1.2]",
                    unavailable ? "text-fg-60" : "text-foil",
                  )}
                >
                  {formatMoney(product.minPrice)}
                </span>
              </p>

              {product.quoteOnly ? (
                <Link href={`/custom-order?product=${product.slug}`} aria-label={`Request a quote for ${product.name}`} className={cartTarget}>
                  <ArrowDisc tone={unavailable ? "neutral" : "outline"} />
                </Link>
              ) : !unavailable && product.quickAdd && product.defaultVariantId ? (
                <AddToCartIcon productId={product.id} variantId={product.defaultVariantId} name={product.name} />
              ) : (
                <Link href={href} aria-label={unavailable ? `View ${product.name}` : `Choose options for ${product.name}`} className={cartTarget}>
                  <ArrowDisc tone={unavailable ? "neutral" : "outline"} />
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
