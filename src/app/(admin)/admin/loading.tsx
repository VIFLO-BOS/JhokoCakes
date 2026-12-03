import { Skeleton } from "@/components/ui/skeleton";

/** Shown while a dashboard page loads its data. */
export default function AdminLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-9 w-56 max-w-full" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-28 rounded-panel" />
        ))}
      </div>
      <Skeleton className="h-72 rounded-panel" />
    </div>
  );
}
