import { Skeleton } from "@/components/ui/skeleton";

/** Shown while the request list loads: the heading, the tabs, the filters, then rows. */
export default function CustomOrdersLoading() {
  return (
    <div className="min-w-0" aria-busy="true" aria-label="Loading custom requests">
      <Skeleton className="h-9 w-56 max-w-full" />
      <Skeleton className="mt-3 h-5 w-full max-w-xl" />
      <div className="mt-8 grid min-w-0 gap-5">
        <Skeleton className="h-11 w-full max-w-3xl rounded-full" />
        <Skeleton className="h-11 w-full rounded-control" />
        <div className="grid min-w-0 gap-4 sm:grid-cols-2 xl:max-w-3xl">
          <Skeleton className="h-16 rounded-control" />
          <Skeleton className="h-16 rounded-control" />
        </div>
        <div className="grid min-w-0 gap-3">
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton key={index} className="h-20 rounded-panel" />
          ))}
        </div>
      </div>
    </div>
  );
}
