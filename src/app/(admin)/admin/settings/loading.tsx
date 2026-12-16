import { Skeleton } from "@/components/ui/skeleton";

/** Shown while a settings section loads: the header, the section tabs, then the form panel. */
export default function SettingsLoading() {
  return (
    <div className="min-w-0" aria-busy="true" aria-label="Loading settings">
      <Skeleton className="h-9 w-40 max-w-full" />
      <Skeleton className="mt-3 h-5 w-full max-w-xl" />
      <Skeleton className="mt-8 h-11 w-full max-w-3xl rounded-full" />
      <div className="mt-6 min-w-0 rounded-panel border border-line bg-white p-4 sm:p-6">
        <Skeleton className="h-6 w-48 max-w-full" />
        <Skeleton className="mt-2 h-4 w-full max-w-lg" />
        <div className="mt-6 grid min-w-0 gap-4 sm:grid-cols-2">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-16 rounded-control" />
          ))}
        </div>
      </div>
    </div>
  );
}
