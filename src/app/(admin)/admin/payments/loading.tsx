import { Skeleton } from "@/components/ui/skeleton";

/** Shown while the payment list loads: the header, the totals, the filters, then the rows. */
export default function PaymentsLoading() {
  return (
    <div className="min-w-0" aria-busy="true" aria-label="Loading payments">
      <Skeleton className="h-9 w-48 max-w-full" />
      <Skeleton className="mt-3 h-5 w-full max-w-xl" />
      <div className="mt-8 grid min-w-0 gap-3 xs:grid-cols-2 xl:grid-cols-5">
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-28 rounded-panel" />
        ))}
      </div>
      <Skeleton className="mt-6 h-11 w-72 max-w-full rounded-full" />
      <Skeleton className="mt-5 h-11 w-full rounded-control" />
      <div className="mt-5 grid min-w-0 gap-3">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-16 rounded-panel" />
        ))}
      </div>
    </div>
  );
}
