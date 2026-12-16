import { Skeleton } from "@/components/ui/skeleton";

/** Shown while reconciliation loads: the header, the run form and latest run, then the lists. */
export default function ReconciliationLoading() {
  return (
    <div className="min-w-0" aria-busy="true" aria-label="Loading reconciliation">
      <Skeleton className="h-5 w-28" />
      <Skeleton className="mt-4 h-9 w-56 max-w-full" />
      <Skeleton className="mt-3 h-5 w-full max-w-xl" />
      <div className="mt-8 grid min-w-0 gap-6 lg:grid-cols-2">
        <Skeleton className="h-64 rounded-panel" />
        <Skeleton className="h-64 rounded-panel" />
      </div>
      <Skeleton className="mt-6 h-40 rounded-panel" />
      <Skeleton className="mt-6 h-56 rounded-panel" />
    </div>
  );
}
