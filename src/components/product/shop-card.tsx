import { ShoppingCart, Star } from "lucide-react";
import Link from "next/link";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { ProductCardData } from "@/modules/catalog/types";
import { MediaImg } from "@/components/brand/media-image";
import { AddToCartIcon, WishlistHeart } from "@/components/product/card-actions";
import { cartCircle } from "@/components/product/card-styles";

/**
 * The storefront product card (the pink-and-white design of December 2026): photo with a heart
 * and a badge, then the name, stars, price and a round pink cart button.
 *
 * The cart button adds the product straight to the cart when it has a single configuration;
 * otherwise it opens the product page to choose. Stars appear only once the product has
 * approved reviews.
 */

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

export function ShopCard({ product, sizes, priority = false, className }: { product: ProductCardData; sizes: string; priority?: boolean; className?: string }) {
  const href = `/product/${product.slug}`;
  const badge = badgeFor(product);
  const unavailable = product.soldOut || product.availabilityMode === "unavailable";
  const image = product.images[0];

  return (
    <article
      className={cn(
        "group/card flex h-full flex-col overflow-hidden rounded-2xl border border-black/[0.04] bg-white shadow-card transition-[transform,box-shadow] duration-500 ease-[var(--ease-expo)] hover:-translate-y-1.5 hover:shadow-overlay",
        className,
      )}
    >
      <div className="relative aspect-[6/5] overflow-hidden bg-rose-tint">
        <Link href={href} tabIndex={-1} aria-hidden className="absolute inset-0">
          {image ? <MediaImg image={image} fill sizes={sizes} priority={priority} alt="" className="transition-transform duration-700 ease-[var(--ease-expo)] group-hover/card:scale-[1.06]" /> : null}
        </Link>
        {badge ? (
          <span
            className={cn(
              "pointer-events-none absolute left-3 top-3 rounded-full px-2.5 py-1 text-[0.625rem] font-semibold uppercase tracking-[0.1em] text-white",
              unavailable ? "bg-ink/80" : "bg-rose",
            )}
          >
            {badge}
          </span>
        ) : null}
        <WishlistHeart productId={product.id} name={product.name} className="absolute right-1 top-1" />
      </div>

      <div className="flex flex-1 flex-col gap-1.5 p-3.5 sm:p-4">
        <h3 className="line-clamp-2 text-[0.9375rem] font-semibold leading-snug text-ink">
          <Link href={href} className="rounded-sm outline-offset-4 hover:text-rose">
            {product.name}
          </Link>
        </h3>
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
        <div className="mt-auto flex items-center justify-between gap-2 pt-1.5">
          <p className="price-figures min-w-0 break-anywhere text-base text-ink">{priceText(product)}</p>
          {product.quoteOnly ? (
            <Link href={`/custom-order?product=${product.slug}`} aria-label={`Request a quote for ${product.name}`} className={cartCircle}>
              <ShoppingCart aria-hidden className="size-[1.125rem]" strokeWidth={2} />
            </Link>
          ) : !unavailable && product.quickAdd && product.defaultVariantId ? (
            <AddToCartIcon productId={product.id} variantId={product.defaultVariantId} name={product.name} />
          ) : (
            <Link href={href} aria-label={unavailable ? `View ${product.name}` : `Choose options for ${product.name}`} className={cn(cartCircle, unavailable && "bg-ink/70 shadow-none hover:bg-ink")}>
              <ShoppingCart aria-hidden className="size-[1.125rem]" strokeWidth={2} />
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
      <span className="relative block aspect-square overflow-hidden rounded-2xl bg-rose-tint shadow-card">
        {image ? <MediaImg image={image} fill sizes={sizes} alt="" className="transition-transform duration-700 ease-[var(--ease-expo)] group-hover/mini:scale-[1.06]" /> : null}
      </span>
      <span className="line-clamp-2 text-sm font-semibold leading-snug text-ink group-hover/mini:text-rose">{product.name}</span>
      <span className="price-figures -mt-1 text-sm text-ink">{priceText(product)}</span>
    </Link>
  );
}
