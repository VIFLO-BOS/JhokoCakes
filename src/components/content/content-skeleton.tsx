import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

/** Loading placeholders in the shape of each content page, so nothing jumps when it arrives. */

function IntroSkeleton({ label, narrow = false }: { label: string; narrow?: boolean }) {
  return (
    <div className={cn(narrow ? "container-narrow" : "container-page", "pt-4 sm:pt-8")}>
      <p className="sr-only" role="status">
        {label}
      </p>
      <Skeleton className="h-5 w-32 rounded-full" />
      <div className="mt-6 max-w-3xl sm:mt-10">
        <Skeleton className="h-3 w-20 rounded-full" />
        <Skeleton className="mt-5 h-11 w-4/5 rounded-full" />
        <Skeleton className="mt-6 h-4 w-full rounded-full" />
        <Skeleton className="mt-2.5 h-4 w-2/3 rounded-full" />
      </div>
    </div>
  );
}

function TextLines({ count = 4 }: { count?: number }) {
  return (
    <div className="flex flex-col gap-2.5">
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} className={cn("h-4 rounded-full", index === count - 1 ? "w-3/5" : "w-full")} />
      ))}
    </div>
  );
}

/** Privacy, terms: a column of text. */
export function PolicySkeleton({ label = "Loading…" }: { label?: string }) {
  return (
    <div aria-busy="true" className="pb-16 sm:pb-24">
      <IntroSkeleton label={label} narrow />
      <div className="container-narrow mt-10 flex flex-col gap-8 sm:mt-14">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="flex flex-col gap-4">
            <Skeleton className="h-7 w-1/2 rounded-full" />
            <TextLines count={index === 0 ? 3 : 4} />
          </div>
        ))}
      </div>
    </div>
  );
}

/** About: heading beside a photograph, then cards. */
export function AboutSkeleton() {
  return (
    <div aria-busy="true" className="container-page pt-4 pb-16 sm:pt-8 sm:pb-24">
      <p className="sr-only" role="status">
        Loading our story…
      </p>
      <Skeleton className="h-5 w-32 rounded-full" />
      <div className="mt-6 grid items-center gap-8 sm:mt-10 lg:grid-cols-2 lg:gap-14">
        <div>
          <Skeleton className="h-3 w-20 rounded-full" />
          <Skeleton className="mt-5 h-12 w-11/12 rounded-full" />
          <Skeleton className="mt-3 h-12 w-2/3 rounded-full" />
          <div className="mt-6">
            <TextLines count={3} />
          </div>
        </div>
        <Skeleton className="aspect-[3/2] w-full rounded-card bg-blush-soft" />
      </div>
      <div className="mt-14 grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} className="h-40 rounded-card" />
        ))}
      </div>
    </div>
  );
}

/** Gallery: columns of photographs. */
export function GallerySkeleton() {
  const heights = ["h-64", "h-80", "h-56", "h-72", "h-60", "h-80"];
  return (
    <div aria-busy="true" className="pb-16 sm:pb-24">
      <IntroSkeleton label="Loading the gallery…" />
      <div className="container-page mt-10 columns-1 gap-4 xs:columns-2 sm:mt-14 lg:columns-3 lg:gap-5">
        {heights.map((height, index) => (
          <div key={index} className="mb-4 break-inside-avoid lg:mb-5">
            <Skeleton className={cn("w-full rounded-media bg-blush-soft", height)} />
            <Skeleton className="mt-3 h-4 w-2/3 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Contact: details beside the form. */
export function ContactSkeleton() {
  return (
    <div aria-busy="true" className="pb-16 sm:pb-24">
      <IntroSkeleton label="Loading contact details…" />
      <div className="container-page mt-10 grid gap-6 sm:mt-14 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-10">
        <Skeleton className="h-96 rounded-card" />
        <div className="flex flex-col gap-4 rounded-card bg-white p-6 shadow-card">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index}>
              <Skeleton className="h-4 w-24 rounded-full" />
              <Skeleton className="mt-2 h-11 w-full" />
            </div>
          ))}
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    </div>
  );
}

/** FAQ and delivery: sections of rows. */
export function SectionsSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true" className="pb-16 sm:pb-24">
      <IntroSkeleton label={label} />
      <div className="container-page mt-10 flex flex-col gap-12 sm:mt-14">
        {Array.from({ length: 2 }, (_, section) => (
          <div key={section} className="flex flex-col gap-3">
            <Skeleton className="h-8 w-56 rounded-full" />
            {Array.from({ length: 4 }, (_, row) => (
              <Skeleton key={row} className="h-14 w-full" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
