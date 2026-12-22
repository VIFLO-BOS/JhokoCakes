import { Skeleton } from "@/components/ui/skeleton";
import { ACCOUNT_PANEL } from "@/components/account/account-header";
import { cn } from "@/lib/utils";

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
    <div className="mb-8 min-[50.625rem]:mb-10">
      {back ? <Skeleton className="mb-4 h-5 w-28 rounded-full bg-noir-tile" /> : null}
      <Skeleton className="h-[46px] w-36 rounded-full bg-noir-tile" />
      <Skeleton className="mt-5 h-10 w-64 rounded-full bg-noir-tile min-[50.625rem]:h-12" />
      <Skeleton className="mt-4 h-5 w-full max-w-md rounded-full bg-noir-tile" />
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
          <Skeleton key={index} className="h-24 rounded-2xl border border-hair-10 bg-noir-raised md:h-16" />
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
      <div className={cn("grid grid-cols-1 gap-4", tall ? "xs:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-2 xl:grid-cols-3")}>
        {Array.from({ length: cards }, (_, index) => (
          <Skeleton key={index} className={cn("rounded-2xl border border-hair-10 bg-noir-raised", tall ? "aspect-[3/4]" : "h-56")} />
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
      <Skeleton className="h-24 rounded-2xl border border-hair-10 bg-noir-raised" />
      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
        <div className="flex flex-col gap-6">
          <Skeleton className="h-72 rounded-2xl border border-hair-10 bg-noir-raised" />
          <Skeleton className="h-40 rounded-2xl border border-hair-10 bg-noir-raised" />
        </div>
        <div className="flex flex-col gap-6">
          <Skeleton className="h-56 rounded-2xl border border-hair-10 bg-noir-raised" />
          <Skeleton className="h-40 rounded-2xl border border-hair-10 bg-noir-raised" />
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
      <div className="grid grid-cols-1 gap-3 2xs:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-24 rounded-2xl border border-hair-10 bg-noir-raised" />
        ))}
      </div>
      <div className="mt-6 grid gap-6 min-[50.625rem]:grid-cols-2">
        <Skeleton className="h-56 rounded-2xl border border-hair-10 bg-noir-raised" />
        <Skeleton className="h-56 rounded-2xl border border-hair-10 bg-noir-raised" />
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
          <div key={index} className={cn(ACCOUNT_PANEL, "flex flex-col gap-4")}>
            <Skeleton className="h-6 w-40 rounded-full bg-noir-tile" />
            <Skeleton className="h-12 bg-noir-sunken" />
            <Skeleton className="h-12 bg-noir-sunken" />
            <Skeleton className="h-12 w-36 rounded-full bg-noir-tile" />
          </div>
        ))}
      </div>
    </div>
  );
}
