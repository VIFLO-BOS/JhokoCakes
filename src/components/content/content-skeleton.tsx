import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Loading placeholders in the shape of each content page, so nothing jumps when it arrives. They stand still: the motion rules allow no looping shimmer. */

function Bar({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("max-w-full rounded-full bg-noir-tile", className)} />;
}

function Block({ className, children }: { className?: string; children?: ReactNode }) {
  return (
    <div aria-hidden="true" className={cn("max-w-full rounded-2xl border border-hair-05 bg-noir-raised", className)}>
      {children}
    </div>
  );
}

/** The page header: breadcrumb, tag pill, heading and lead, centred or left-aligned as the page's own header is. */
function IntroSkeleton({ label, narrow = false, align = "center", crumbs = true }: { label: string; narrow?: boolean; align?: "center" | "left"; crumbs?: boolean }) {
  const center = align === "center";
  return (
    <div className={cn(narrow ? "container-site-narrow" : "container-site", "pt-4 min-[50.625rem]:pt-8")}>
      <p className="sr-only" role="status">
        {label}
      </p>
      <div className={cn("flex flex-col", center ? "items-center" : "items-start")}>
        {crumbs ? <Bar className="my-3.5 h-4 w-32" /> : null}
        <Bar className={cn("h-[2.875rem] w-40", crumbs ? "mt-6 min-[50.625rem]:mt-12" : "mt-10 min-[50.625rem]:mt-16")} />
        <Bar className="mt-6 h-9 w-4/5 max-w-[36rem] min-[50.625rem]:mt-8 min-[50.625rem]:h-12" />
        <Bar className="mt-3 h-9 w-3/5 max-w-[26rem] min-[50.625rem]:h-12" />
        <Bar className="mt-8 h-4 w-full max-w-[34rem] min-[50.625rem]:mt-10" />
        <Bar className="mt-2.5 h-4 w-2/3 max-w-[24rem]" />
      </div>
    </div>
  );
}

function TextLines({ count = 4 }: { count?: number }) {
  return (
    <div className="flex flex-col gap-2.5">
      {Array.from({ length: count }, (_, index) => (
        <Bar key={index} className={cn("h-4", index === count - 1 ? "w-3/5" : "w-full")} />
      ))}
    </div>
  );
}

/** Privacy, terms: a column of text. */
export function PolicySkeleton({ label = "Loading the page" }: { label?: string }) {
  return (
    <div aria-busy="true" className="pb-10">
      <IntroSkeleton label={label} narrow />
      <div className="container-site-narrow mt-16 min-[50.625rem]:mt-20">
        <div className="mx-auto flex max-w-[68ch] flex-col gap-10">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="flex flex-col gap-5">
              <Bar className="h-7 w-1/2" />
              <TextLines count={index === 0 ? 3 : 4} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** About: the header, a wide photograph, then cards. */
export function AboutSkeleton() {
  return (
    <div aria-busy="true" className="pb-10">
      <IntroSkeleton label="Loading the page" />
      <div className="container-site-narrow mt-16 min-[50.625rem]:mt-20">
        <Block className="aspect-[3/2] w-full" />
        <div className="mt-6 grid gap-2 min-[50.625rem]:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <Block key={index} className="h-56" />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Gallery: the filter row, then cards of photographs. */
export function GallerySkeleton() {
  return (
    <div aria-busy="true" className="pb-10">
      <IntroSkeleton label="Loading the gallery" />
      <div className="container-site mt-16 min-[50.625rem]:mt-20">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 min-[50.625rem]:grid-cols-6">
          {Array.from({ length: 5 }, (_, index) => (
            <Block key={index} className={cn("p-3 pb-[1.375rem] 2xs:p-4 2xs:pb-[1.375rem]", index < 2 ? "min-[50.625rem]:col-span-3" : "min-[50.625rem]:col-span-2", index === 4 && "sm:max-[50.5625rem]:col-span-2")}>
              <div className={cn("w-full rounded-lg bg-noir-sunken", index < 2 ? "aspect-[318/358] min-[50.625rem]:aspect-[611/358]" : "aspect-[318/228] min-[50.625rem]:aspect-[389/228]")} />
              <Bar className="mt-8 h-6 w-2/3" />
            </Block>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Contact: the form beside the details. */
export function ContactSkeleton() {
  return (
    <div aria-busy="true" className="pb-10">
      <IntroSkeleton label="Loading contact details" />
      <div className="container-site mt-16 grid gap-6 min-[50.625rem]:mt-20 min-[50.625rem]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Block className="flex flex-col gap-5 p-4 2xs:p-6 min-[50.625rem]:p-8">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index}>
              <Bar className="h-4 w-24" />
              <div className="mt-2 h-12 w-full rounded-xl bg-noir-sunken" />
            </div>
          ))}
          <div className="h-36 w-full rounded-xl bg-noir-sunken" />
        </Block>
        <Block className="h-96" />
      </div>
    </div>
  );
}

/** FAQ and delivery: sections of rows. */
export function SectionsSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true" className="pb-10">
      <IntroSkeleton label={label} />
      <div className="container-site mt-16 flex flex-col gap-16 min-[50.625rem]:mt-20">
        {Array.from({ length: 2 }, (_, section) => (
          <div key={section} className="grid gap-6 min-[50.625rem]:grid-cols-[minmax(0,556fr)_minmax(0,644fr)] min-[50.625rem]:gap-x-16">
            <Bar className="h-9 w-56" />
            <div className="flex flex-col gap-[13px]">
              {Array.from({ length: 4 }, (_, row) => (
                <div key={row} aria-hidden="true" className="h-[5.5rem] w-full rounded-2xl border border-hair-05" />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** The custom order form and the unsubscribe page: a header, then a form card with a side panel (or the card alone with `narrow`). */
export function FormSkeleton({ label, narrow = false }: { label: string; narrow?: boolean }) {
  return (
    <div aria-busy="true" className="pb-10">
      <IntroSkeleton label={label} narrow={narrow} crumbs={!narrow} />
      <div className={cn(narrow ? "container-site-narrow" : "container-site", "mt-16 grid gap-6 min-[50.625rem]:mt-20", !narrow && "lg:grid-cols-[minmax(0,1fr)_22rem]")}>
        <Block className={cn("flex flex-col gap-5 p-4 2xs:p-6 min-[50.625rem]:p-8", narrow && "mx-auto w-full max-w-[36rem]")}>
          <Bar className="h-7 w-48" />
          {Array.from({ length: narrow ? 1 : 3 }, (_, index) => (
            <div key={index}>
              <Bar className="h-4 w-28" />
              <div className="mt-2 h-12 w-full rounded-xl bg-noir-sunken" />
            </div>
          ))}
          <Bar className="h-12 w-40" />
        </Block>
        {narrow ? null : <Block className="h-80" />}
      </div>
    </div>
  );
}

/** A request or a quotation: a left-aligned header, then panels in two columns. */
export function RecordSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true" className="pb-10">
      <IntroSkeleton label={label} align="left" crumbs={false} />
      <div className="container-site mt-12 grid gap-6 min-[50.625rem]:mt-16 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <Block className="h-96" />
        <div className="flex flex-col gap-6">
          <Block className="h-56" />
          <Block className="h-40" />
        </div>
      </div>
    </div>
  );
}
