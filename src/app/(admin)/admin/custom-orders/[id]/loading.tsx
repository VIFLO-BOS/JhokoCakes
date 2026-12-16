import { Skeleton } from "@/components/ui/skeleton";

/** Shown while a request loads: the header, the badges, then the two columns of panels. */
export default function CustomOrderLoading() {
  return (
    <div className="min-w-0" aria-busy="true" aria-label="Loading the request">
      <Skeleton className="h-5 w-36" />
      <Skeleton className="mt-4 h-9 w-64 max-w-full" />
      <Skeleton className="mt-3 h-5 w-full max-w-md" />
      <div className="mt-4 flex flex-wrap gap-2">
        <Skeleton className="h-7 w-20 rounded-full" />
        <Skeleton className="h-7 w-24 rounded-full" />
        <Skeleton className="h-7 w-32 rounded-full" />
      </div>
      <div className="mt-8 grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="grid min-w-0 content-start gap-6">
          <Skeleton className="h-96 rounded-panel" />
          <Skeleton className="h-72 rounded-panel" />
          <Skeleton className="h-64 rounded-panel" />
        </div>
        <div className="grid min-w-0 content-start gap-6">
          <Skeleton className="h-64 rounded-panel" />
          <Skeleton className="h-48 rounded-panel" />
        </div>
      </div>
    </div>
  );
}
