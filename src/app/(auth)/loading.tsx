import { Skeleton } from "@/components/ui/skeleton";

/** Shown inside the card while a sign-in page checks the session: the heading, help line, two fields and the button. */
export default function AuthLoading() {
  return (
    <div className="grid gap-4" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-8 w-44 bg-noir-tile" />
      <Skeleton className="h-5 w-full bg-noir-tile" />
      <Skeleton className="mt-2 h-12 w-full bg-noir-tile" />
      <Skeleton className="h-12 w-full bg-noir-tile" />
      <Skeleton className="mt-1 h-12 w-full rounded-full bg-noir-tile" />
    </div>
  );
}
