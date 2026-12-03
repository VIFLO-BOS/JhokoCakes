import { ProductCardSkeleton, ProductGrid } from "@/components/product/product-card";
import { Skeleton } from "@/components/ui/skeleton";

/** Placeholder in the shape of the shop listing, so nothing jumps when it arrives. */
export function ShopSkeleton() {
  return (
    <div className="container-page pt-4 pb-16 sm:pt-8 sm:pb-24" aria-busy="true">
      <p className="sr-only" role="status">
        Loading the menu…
      </p>
      <Skeleton className="h-5 w-40 rounded-full" />
      <div className="mt-4 max-w-3xl sm:mt-6">
        <Skeleton className="h-3 w-20 rounded-full" />
        <Skeleton className="mt-4 h-10 w-3/4 rounded-full" />
        <Skeleton className="mt-5 h-4 w-full rounded-full" />
        <Skeleton className="mt-2.5 h-4 w-2/3 rounded-full" />
      </div>
      <div className="mt-5 sm:mt-8 lg:grid lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:gap-10 xl:grid-cols-[15rem_minmax(0,1fr)] xl:gap-12">
        <div className="flex gap-2 overflow-hidden py-2.5 lg:hidden">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-11 w-28 shrink-0 rounded-full" />
          ))}
        </div>
        <div className="hidden flex-col gap-2 lg:flex">
          <Skeleton className="mb-2 h-3 w-24 rounded-full" />
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-12 w-full" />
          ))}
        </div>
        <div className="mt-4 min-w-0 lg:mt-0">
          <div className="flex flex-col gap-3 sm:flex-row">
            <Skeleton className="h-11 w-full sm:flex-1" />
            <Skeleton className="h-11 w-full rounded-full sm:w-44 lg:w-72 lg:rounded-control" />
          </div>
          <div className="mt-4 hidden gap-3 lg:flex">
            <Skeleton className="h-16 w-80" />
            <Skeleton className="h-16 w-96" />
          </div>
          <Skeleton className="mt-5 h-4 w-32 rounded-full" />
          <ProductGrid dense className="mt-4">
            {Array.from({ length: 6 }, (_, index) => (
              <ProductCardSkeleton key={index} />
            ))}
          </ProductGrid>
        </div>
      </div>
    </div>
  );
}

/** Placeholder in the shape of a collection landing page. */
export function CollectionSkeleton() {
  return (
    <div className="container-page pt-4 pb-16 sm:pt-8" aria-busy="true">
      <p className="sr-only" role="status">
        Loading the collection…
      </p>
      <Skeleton className="h-5 w-32 rounded-full" />
      <div className="mt-6 grid items-center gap-8 sm:mt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-14">
        <div>
          <Skeleton className="h-3 w-20 rounded-full" />
          <Skeleton className="mt-5 h-12 w-11/12 rounded-full" />
          <Skeleton className="mt-3 h-12 w-2/3 rounded-full" />
          <Skeleton className="mt-6 h-4 w-full rounded-full" />
          <Skeleton className="mt-2.5 h-4 w-4/5 rounded-full" />
          <div className="mt-8 flex flex-col gap-3 xs:flex-row">
            <Skeleton className="h-13 w-full rounded-full xs:w-44" />
            <Skeleton className="h-13 w-full rounded-full xs:w-56" />
          </div>
        </div>
        <Skeleton className="aspect-[3/2] w-full rounded-card bg-blush-soft" />
      </div>
      <div className="mt-14 grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} className="h-44 rounded-card" />
        ))}
      </div>
    </div>
  );
}
