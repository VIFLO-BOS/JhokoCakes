import { cn } from "@/lib/utils";
import { FLOW_PAGE, FLOW_PAGE_NARROW, PANEL } from "@/components/checkout/styles";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Still placeholders (no shimmer: the motion rules allow nothing that loops) in the shape of the
 * pages they stand in for, so nothing jumps when the real content arrives.
 */

function Announce({ label }: { label: string }) {
  return (
    <p className="sr-only" role="status">
      {label}
    </p>
  );
}

/** An order or quotation page: status header, then a main column and a side column. */
export function OrderPageSkeleton({ label = "Loading your order…" }: { label?: string }) {
  return (
    <div className={FLOW_PAGE} aria-busy="true">
      <Announce label={label} />
      <Skeleton className="size-12 rounded-full" />
      <Skeleton className="mt-4 h-3 w-40 rounded-full" />
      <Skeleton className="mt-3 h-10 w-4/5 max-w-xl rounded-full" />
      <Skeleton className="mt-4 h-4 w-full max-w-2xl rounded-full" />
      <Skeleton className="mt-2 h-4 w-3/4 max-w-xl rounded-full" />
      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
        <div className="flex flex-col gap-6">
          <Skeleton className="h-28 rounded-card" />
          <Skeleton className="h-72 rounded-card" />
        </div>
        <div className="flex flex-col gap-6">
          <Skeleton className="h-56 rounded-card" />
          <Skeleton className="h-40 rounded-card" />
        </div>
      </div>
    </div>
  );
}

/** A page that is mostly one form, with a short introduction above it. */
export function FormPageSkeleton({ label = "Loading…", narrow = false }: { label?: string; narrow?: boolean }) {
  return (
    <div className={narrow ? FLOW_PAGE_NARROW : FLOW_PAGE} aria-busy="true">
      <Announce label={label} />
      <Skeleton className="h-3 w-36 rounded-full" />
      <Skeleton className="mt-4 h-10 w-4/5 max-w-lg rounded-full" />
      <Skeleton className="mt-4 h-4 w-full max-w-xl rounded-full" />
      <div className={cn(PANEL, "mt-8 flex flex-col gap-4 sm:p-8")}>
        <Skeleton className="h-4 w-32 rounded-full" />
        <Skeleton className="h-11" />
        <Skeleton className="h-4 w-40 rounded-full" />
        <Skeleton className="h-11" />
        <Skeleton className="h-24" />
        <Skeleton className="h-12 w-48 rounded-full" />
      </div>
    </div>
  );
}
