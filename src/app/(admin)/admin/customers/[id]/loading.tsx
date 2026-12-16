import { Skeleton } from "@/components/ui/skeleton";

/** Shown while a customer loads: the header, the figures, then the two columns of panels. */
export default function CustomerLoading() {
  return (
    <div className="min-w-0" aria-busy="true" aria-label="Loading the customer">
      <Skeleton className="h-5 w-28" />
      <Skeleton className="mt-4 h-9 w-64 max-w-full" />
      <div className="mt-8 grid min-w-0 gap-3 xs:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-28 rounded-panel" />
        ))}
      </div>
      <div className="mt-6 grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="grid min-w-0 content-start gap-6">
          <Skeleton className="h-80 rounded-panel" />
          <Skeleton className="h-56 rounded-panel" />
        </div>
        <div className="grid min-w-0 content-start gap-6">
          <Skeleton className="h-64 rounded-panel" />
          <Skeleton className="h-40 rounded-panel" />
        </div>
      </div>
    </div>
  );
}
