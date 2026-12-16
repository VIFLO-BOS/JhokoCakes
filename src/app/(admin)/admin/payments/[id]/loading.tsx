import { Skeleton } from "@/components/ui/skeleton";

/** Shown while a payment loads: the header, the badges, then the two columns of panels. */
export default function PaymentLoading() {
  return (
    <div className="min-w-0" aria-busy="true" aria-label="Loading the payment">
      <Skeleton className="h-5 w-28" />
      <Skeleton className="mt-4 h-9 w-72 max-w-full" />
      <div className="mt-4 flex gap-2">
        <Skeleton className="h-7 w-24 rounded-full" />
        <Skeleton className="h-7 w-20 rounded-full" />
      </div>
      <div className="mt-8 grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="grid min-w-0 content-start gap-6">
          <Skeleton className="h-44 rounded-panel" />
          <Skeleton className="h-96 rounded-panel" />
          <Skeleton className="h-40 rounded-panel" />
        </div>
        <div className="grid min-w-0 content-start gap-6">
          <Skeleton className="h-64 rounded-panel" />
          <Skeleton className="h-40 rounded-panel" />
        </div>
      </div>
    </div>
  );
}
