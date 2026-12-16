import { Skeleton } from "@/components/ui/skeleton";

/** Shown while a content tab loads: the heading, the tabs, then the editor panels. */
export default function ContentLoading() {
  return (
    <div className="min-w-0" aria-busy="true" aria-label="Loading site content">
      <Skeleton className="h-9 w-48 max-w-full" />
      <Skeleton className="mt-3 h-5 w-full max-w-2xl" />
      <Skeleton className="mt-8 h-11 w-full max-w-3xl rounded-full" />
      <div className="mt-6 grid min-w-0 gap-5">
        <Skeleton className="h-20 rounded-panel" />
        <Skeleton className="h-96 rounded-panel" />
        <Skeleton className="h-64 rounded-panel" />
      </div>
    </div>
  );
}
