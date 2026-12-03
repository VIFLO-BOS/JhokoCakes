import { Skeleton } from "@/components/ui/skeleton";

/** Placeholder in the shape of the product page, so nothing jumps when it arrives. */
export default function ProductLoading() {
  return (
    <div className="container-page pt-4 sm:pt-8" aria-busy="true">
      <p className="sr-only" role="status">
        Loading product…
      </p>
      <Skeleton className="h-5 w-48 rounded-full" />
      <div className="mt-4 grid gap-8 sm:mt-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-14">
        <div className="flex flex-col gap-3">
          <Skeleton className="aspect-square w-full rounded-card bg-blush-soft" />
          <div className="flex gap-2">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="size-16 shrink-0 sm:size-20" />
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-5">
          <Skeleton className="h-3 w-24 rounded-full" />
          <Skeleton className="h-10 w-4/5 rounded-full" />
          <Skeleton className="h-5 w-3/5 rounded-full" />
          <div className="flex flex-col gap-3 border-y border-line py-5">
            <Skeleton className="h-8 w-32 rounded-full" />
            <Skeleton className="h-4 w-44 rounded-full" />
          </div>
          <Skeleton className="h-4 w-full rounded-full" />
          <Skeleton className="h-4 w-11/12 rounded-full" />
          <Skeleton className="h-4 w-3/4 rounded-full" />
          <div className="mt-2 grid grid-cols-1 gap-2 xs:grid-cols-2">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-20" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
