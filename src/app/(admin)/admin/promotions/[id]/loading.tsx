import { Skeleton } from "@/components/ui/skeleton";

/** Shown while a coupon loads: the header, its summary, then the form. */
export default function CouponLoading() {
  return (
    <div className="min-w-0" aria-busy="true" aria-label="Loading coupon">
      <Skeleton className="h-5 w-32 max-w-full" />
      <Skeleton className="mt-4 h-9 w-48 max-w-full" />
      <Skeleton className="mt-8 h-40 rounded-panel" />
      <Skeleton className="mt-5 h-11 w-48 max-w-full rounded-full" />
      <div className="mt-5 grid min-w-0 gap-5">
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} className="h-56 rounded-panel" />
        ))}
      </div>
    </div>
  );
}
