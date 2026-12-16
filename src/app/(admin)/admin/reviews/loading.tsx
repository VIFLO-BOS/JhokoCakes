import { Skeleton } from "@/components/ui/skeleton";

/** Shown while reviews load: the header, the tabs, then the cards. */
export default function ReviewsLoading() {
  return (
    <div className="min-w-0" aria-busy="true" aria-label="Loading reviews">
      <Skeleton className="h-9 w-48 max-w-full" />
      <Skeleton className="mt-3 h-5 w-full max-w-xl" />
      <Skeleton className="mt-8 h-11 w-64 max-w-full rounded-full" />
      <div className="mt-5 grid min-w-0 gap-3">
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} className="h-48 rounded-panel" />
        ))}
      </div>
    </div>
  );
}
