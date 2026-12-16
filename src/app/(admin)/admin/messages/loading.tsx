import { Skeleton } from "@/components/ui/skeleton";

/** Shown while the inbox loads: the heading, the section tabs, the filters, then message cards. */
export default function MessagesLoading() {
  return (
    <div className="min-w-0" aria-busy="true" aria-label="Loading messages">
      <Skeleton className="h-9 w-48 max-w-full" />
      <Skeleton className="mt-3 h-5 w-full max-w-lg" />
      <div className="mt-8 grid min-w-0 gap-5">
        <Skeleton className="h-11 w-64 max-w-full rounded-full" />
        <div className="grid min-w-0 gap-4 md:grid-cols-[minmax(0,1fr)_16rem]">
          <Skeleton className="h-11 rounded-control" />
          <Skeleton className="h-11 rounded-control" />
        </div>
        <div className="grid min-w-0 gap-4">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-56 rounded-panel" />
          ))}
        </div>
      </div>
    </div>
  );
}
