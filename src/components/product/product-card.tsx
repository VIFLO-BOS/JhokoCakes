import { cn } from "@/lib/utils";
import { ShopCard } from "@/components/product/shop-card";

/**
 * The product card and its grid. Every page that lists products uses the storefront card from
 * `shop-card.tsx`, so a product looks the same on the home page, the shop, a collection, the
 * wishlist and "you may also like" rows.
 */
export { ShopCard as ProductCard };

/**
 * The standard responsive grid for product cards: 1 column, 2 from 480px, 4 from 1024px, the
 * same as the home page. `dense` is for grids beside a sidebar, which keep the cards the same
 * size by showing one fewer across: 2 columns until 1280px, then 3.
 */
export function ProductGrid({ children, className, dense = false }: { children: React.ReactNode; className?: string; dense?: boolean }) {
  return <div className={cn("grid grid-cols-1 gap-4 xs:grid-cols-2 sm:gap-5", dense ? "xl:grid-cols-3" : "lg:grid-cols-4", className)}>{children}</div>;
}

/** Placeholder shown while a grid of cards loads. Matches the card's shape so nothing jumps. */
export function ProductCardSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-[1.25rem] border border-line bg-white" aria-hidden>
      <div className="aspect-[6/5] animate-pulse bg-blush-soft" />
      <div className="space-y-3 p-3.5 sm:p-4">
        <div className="h-5 w-3/4 animate-pulse rounded-full bg-ivory-deep" />
        <div className="flex items-center justify-between pt-1">
          <div className="h-5 w-24 animate-pulse rounded-full bg-ivory-deep" />
          <div className="size-11 animate-pulse rounded-full bg-ivory-deep" />
        </div>
      </div>
    </div>
  );
}
