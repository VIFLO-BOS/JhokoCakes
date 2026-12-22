import { cn } from "@/lib/utils";
import { LARGE_CARD_NAME, LARGE_CARD_PAD, type ProductCardSize, ShopCard } from "@/components/product/shop-card";

/**
 * The product card and its grid. Every page that lists products uses the storefront card from
 * `shop-card.tsx`, so a product looks the same on the home page, the shop, a collection, the
 * wishlist and "you may also like" rows.
 */
export { ShopCard as ProductCard };
export type { ProductCardSize };

/**
 * The standard responsive grid for product cards: 1 column, 2 from 480px, 4 from 1024px.
 * `dense` is for grids beside a sidebar, which keep the cards the same size by showing one fewer
 * across: 2 columns until 1280px, then 3. The cards in it are the compact size.
 */
export function ProductGrid({ children, className, dense = false }: { children: React.ReactNode; className?: string; dense?: boolean }) {
  return <div className={cn("grid grid-cols-1 gap-3 xs:grid-cols-2 xs:gap-4 xl:gap-6", dense ? "xl:grid-cols-3" : "lg:grid-cols-4", className)}>{children}</div>;
}

const bar = "animate-pulse rounded-full bg-noir-tile";

/**
 * Placeholder shown while cards load. It copies the card's shell, mat and lines in the same `size`,
 * each stand-in as tall as the line it stands for, so nothing jumps when the cards arrive.
 * The blocks pulse downward from the tile colour, never brighter than it.
 */
export function ProductCardSkeleton({ size = "compact" }: { size?: ProductCardSize }) {
  const large = size === "large";
  return (
    <div className="@container/card flex h-full min-w-0 flex-col" aria-hidden>
      <div className={cn("flex flex-1 flex-col rounded-2xl border border-hair-12 bg-noir-raised", large ? LARGE_CARD_PAD : "p-2")}>
        <div className={cn("aspect-[3/2] animate-pulse bg-noir-tile", large ? "rounded-xl" : "rounded-lg")} />
        <div className={cn("flex flex-1 flex-col", large ? "pt-5 @[17.5rem]/card:pt-6 @[21.875rem]/card:pt-8" : "px-1 pt-3 pb-1 @[17.5rem]/card:px-2 @[17.5rem]/card:pt-4 @[17.5rem]/card:pb-2")}>
          {/* The category line: 14px type on its line height. */}
          {large ? null : <div className={cn(bar, "my-[0.13125rem] h-3.5 w-1/3")} />}
          {/* Stands in for a one-line name. Compact: 17px and 20px type on their line heights. Large: one line of the name's own type. */}
          {large ? (
            <div className={cn("flex h-[1.1em] items-center", LARGE_CARD_NAME)}>
              <div className={cn(bar, "h-[0.8em] w-3/5")} />
            </div>
          ) : (
            <div className="mt-1 flex h-[1.275rem] items-center @[17.5rem]/card:h-6">
              <div className={cn(bar, "h-4 w-4/5")} />
            </div>
          )}
          {/* Large size only: two lines of the description, as most products have. */}
          {large ? (
            <div className="mt-4 flex h-[2.8rem] flex-col justify-around @[17.5rem]/card:mt-5 @[21.875rem]/card:mt-6">
              <div className={cn(bar, "h-3.5 w-full")} />
              <div className={cn(bar, "h-3.5 w-2/3")} />
            </div>
          ) : null}
          <div className={cn("mt-auto", large ? "pt-4 @[17.5rem]/card:pt-5 @[21.875rem]/card:pt-6" : "pt-3 @[17.5rem]/card:pt-4")}>
            <div className="h-px bg-hair-10" />
            <div className={cn("flex justify-between", large ? "mt-4 items-center gap-3 @[21.875rem]/card:mt-5" : "mt-3 items-end gap-2")}>
              <div className={cn(bar, "h-5 w-24")} />
              <div className={cn(bar, "size-11")} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
