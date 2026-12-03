import { Skeleton } from "@/components/ui/skeleton";

/** Shown while a sign-in page checks the session. */
export default function AuthLoading() {
  return (
    <div className="grid gap-5" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-4 w-28" />
      <Skeleton className="h-11 w-48 max-w-full" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="mt-4 h-11 w-full rounded-control" />
      <Skeleton className="h-11 w-full rounded-control" />
      <Skeleton className="mt-2 h-13 w-full rounded-full" />
    </div>
  );
}
