import { cn } from "@/lib/utils";
import { ProductCardSkeleton, ProductGrid } from "@/components/product/product-card";
import { TitleGlow } from "@/components/shop/shop-parts";

/**
 * Placeholders in the shape of the shop listing and of a collection page, so nothing jumps when
 * the page arrives. The blocks stand still (the card placeholders keep their own behaviour) and
 * are the tile colour, a step above the page. Screen readers get one line saying what is loading.
 */

const bar = "max-w-full rounded-full bg-noir-tile";

/** Tag pill, heading and two lines of lead, each as tall as what it stands for. The heading's block carries `text-section`, so its size and margins are measured in the heading's own type size. */
function IntroBars({ className }: { className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col items-center", className)}>
      <div className={cn(bar, "h-[2.875rem] w-36")} />
      <div className={cn(bar, "mt-[calc(2rem+0.2em)] mb-[0.2em] h-[0.7em] w-[7.5em] text-section")} />
      <div className={cn(bar, "mt-10 h-4 w-[34rem]")} />
      <div className={cn(bar, "mt-3 h-4 w-[22rem]")} />
    </div>
  );
}

export function ShopLoading() {
  return (
    <div className="relative" aria-busy="true">
      <TitleGlow />
      <p className="sr-only" role="status">
        Loading the menu
      </p>
      <div aria-hidden="true" className="relative container-site pt-2 pb-8 min-[50.625rem]:pt-4">
        {/* Breadcrumb line. */}
        <div className="flex h-11 items-center justify-center sm:h-7">
          <div className={cn(bar, "h-3.5 w-28")} />
        </div>
        <IntroBars className="mt-6 min-[50.625rem]:mt-10" />

        {/* The category strip. */}
        <div className="mx-auto mt-10 h-14 w-[32.5rem] max-w-full rounded-full border border-hair-10 bg-noir-raised min-[50.625rem]:mt-12" />

        {/* Search and sort, then the filter pills. */}
        <div className="mt-8 flex flex-col gap-3 min-[50.625rem]:mt-10 min-[50.625rem]:flex-row min-[50.625rem]:gap-6">
          <div className="h-12 w-full rounded-control bg-noir-tile min-[50.625rem]:flex-1" />
          <div className="hidden h-12 w-72 rounded-control bg-noir-tile min-[50.625rem]:block" />
        </div>
        <div className="mt-4 flex gap-2 overflow-hidden">
          {[9, 8, 5, 9].map((width, index) => (
            <div key={index} className={cn(bar, "h-11 shrink-0")} style={{ width: `${width}rem` }} />
          ))}
        </div>

        <div className={cn(bar, "mt-9 h-4 w-44")} />
        <ProductGrid className="mt-6">
          {Array.from({ length: 8 }, (_, index) => (
            <ProductCardSkeleton key={index} />
          ))}
        </ProductGrid>
      </div>
    </div>
  );
}

export function CollectionLoading() {
  return (
    <div className="relative" aria-busy="true">
      <TitleGlow className="min-[50.625rem]:left-[28%]" />
      <p className="sr-only" role="status">
        Loading the collection
      </p>
      <div aria-hidden="true" className="relative container-site pt-2 pb-8 min-[50.625rem]:pt-4">
        <div className="flex h-11 items-center justify-center sm:h-7 min-[50.625rem]:justify-start">
          <div className={cn(bar, "h-3.5 w-28")} />
        </div>
        <div className="mt-8 grid items-center gap-12 min-[50.625rem]:mt-12 min-[50.625rem]:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] min-[50.625rem]:gap-10 lg:gap-16">
          <div>
            <IntroBars className="min-[50.625rem]:items-start" />
            <div className="mt-10 flex flex-col gap-3 xs:flex-row xs:justify-center min-[50.625rem]:justify-start">
              <div className={cn(bar, "h-12 w-full xs:w-40")} />
              <div className={cn(bar, "h-12 w-full xs:w-56")} />
            </div>
          </div>
          <div className="aspect-[3/2] w-full rounded-2xl border border-hair-10 bg-noir-tile" />
        </div>
        <div className="mt-20 grid grid-cols-1 gap-2.5 min-[50.625rem]:mt-28 min-[50.625rem]:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="h-44 rounded-2xl border border-hair-10 bg-noir-raised" />
          ))}
        </div>
      </div>
    </div>
  );
}
