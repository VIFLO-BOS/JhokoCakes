import { Skeleton } from "@/components/ui/skeleton";

/** Shown while the customer list loads: the header, the search, then the rows. */
export default function CustomersLoading() {
  return (
    <div className="min-w-0" aria-busy="true" aria-label="Loading customers">
      <Skeleton className="h-9 w-48 max-w-full" />
      <Skeleton className="mt-3 h-5 w-full max-w-xl" />
      <Skeleton className="mt-8 h-11 w-full rounded-control" />
      <div className="mt-5 grid min-w-0 gap-3">
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} className="h-16 rounded-panel" />
        ))}
      </div>
    </div>
  );
}
