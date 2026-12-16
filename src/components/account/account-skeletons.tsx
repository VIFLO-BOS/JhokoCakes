import { Skeleton } from "@/components/ui/skeleton";

/**
 * Still placeholders for the account pages, in the shape of what replaces them, so nothing jumps
 * when the data arrives. They sit inside the account layout's content column.
 */

function Announce({ label }: { label: string }) {
  return (
    <p className="sr-only" role="status">
      {label}
    </p>
  );
}

function HeaderSkeleton({ back = false }: { back?: boolean }) {
  return (
    <div className="mb-6 sm:mb-8">
      {back ? <Skeleton className="mb-4 h-4 w-28 rounded-full" /> : null}
      <Skeleton className="h-8 w-56 rounded-full" />
      <Skeleton className="mt-3 h-4 w-full max-w-md rounded-full" />
    </div>
  );
}

/** A table of rows: orders, payments, custom orders. */
export function AccountListSkeleton({ label = "Loading…", rows = 5 }: { label?: string; rows?: number }) {
  return (
    <div aria-busy="true">
      <Announce label={label} />
      <HeaderSkeleton />
      <div className="grid gap-3">
        {Array.from({ length: rows }, (_, index) => (
          <Skeleton key={index} className="h-24 rounded-panel md:h-16" />
        ))}
      </div>
    </div>
  );
}

/** A grid of cards: addresses, saved products. */
export function AccountCardsSkeleton({ label = "Loading…", cards = 4, tall = false }: { label?: string; cards?: number; tall?: boolean }) {
  return (
    <div aria-busy="true">
      <Announce label={label} />
      <HeaderSkeleton />
      <div className="grid grid-cols-1 gap-4 xs:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: cards }, (_, index) => (
          <Skeleton key={index} className={tall ? "aspect-[3/4] rounded-card" : "h-48 rounded-card"} />
        ))}
      </div>
    </div>
  );
}

/** One record with a main and a side column: an order, a custom request. */
export function AccountDetailSkeleton({ label = "Loading…" }: { label?: string }) {
  return (
    <div aria-busy="true">
      <Announce label={label} />
      <HeaderSkeleton back />
      <Skeleton className="h-24 rounded-card" />
      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
        <div className="flex flex-col gap-6">
          <Skeleton className="h-72 rounded-card" />
          <Skeleton className="h-40 rounded-card" />
        </div>
        <div className="flex flex-col gap-6">
          <Skeleton className="h-56 rounded-card" />
          <Skeleton className="h-40 rounded-card" />
        </div>
      </div>
    </div>
  );
}

/** The overview: figures, then sections. */
export function AccountOverviewSkeleton() {
  return (
    <div aria-busy="true">
      <Announce label="Loading your account…" />
      <HeaderSkeleton />
      <div className="grid grid-cols-1 gap-3 2xs:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-24 rounded-panel" />
        ))}
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Skeleton className="h-56 rounded-card" />
        <Skeleton className="h-56 rounded-card" />
      </div>
    </div>
  );
}

/** Stacked forms: the profile page. */
export function AccountFormsSkeleton({ label = "Loading…" }: { label?: string }) {
  return (
    <div aria-busy="true">
      <Announce label={label} />
      <HeaderSkeleton />
      <div className="grid gap-6">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="flex flex-col gap-4 rounded-card bg-white p-4 shadow-card 2xs:p-5 sm:p-7">
            <Skeleton className="h-6 w-40 rounded-full" />
            <Skeleton className="h-11" />
            <Skeleton className="h-11" />
            <Skeleton className="h-11 w-36 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
