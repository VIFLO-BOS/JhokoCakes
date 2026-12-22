import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { BlurText } from "@/components/motion/reveal";
import { GlowCard } from "@/components/noir/surface";
import { TagPill } from "@/components/noir/tag-pill";

/**
 * Pieces shared by the shop, the category listings, the collection pages and their loading, empty
 * and error screens, so that all of them open the way the home page's sections do.
 */

/** Leads longer than this are shown plainly: a long paragraph sharpening word by word is tiring. */
const BLUR_LEAD_MAX_WORDS = 30;

/**
 * The one soft light behind a page's title. It fades out before every edge of its box, so it never
 * shows a seam against the navigation above it. The parent must be `relative`.
 */
export function TitleGlow({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("pointer-events-none absolute top-[-3rem] left-1/2 h-[26rem] w-[min(100%,64rem)] -translate-x-1/2 bg-[image:radial-gradient(closest-side,rgb(var(--glow)/0.14),rgb(var(--glow)/0.05)_55%,transparent)]", className)}
    />
  );
}

/**
 * A page's header in the home page's terms: tag pill, heading, lead (32px from tag to heading and
 * 40px from heading to lead, as every section header there). The heading is the page's `h1` at
 * the section size. It is on screen when the page opens, so the text sharpens in on load and
 * paints before any script arrives.
 */
export function PageIntro({
  id,
  tag,
  title,
  lead,
  align = "center",
  children,
  className,
}: {
  id?: string;
  tag?: string;
  title: string;
  lead?: string;
  align?: "center" | "left";
  /** Links or buttons under the lead. */
  children?: ReactNode;
  className?: string;
}) {
  const center = align === "center";
  const leadClasses = cn("mt-10 text-lead text-fg-60", center ? "max-w-[42rem]" : "max-w-[36.5rem]");
  return (
    <header className={cn("flex min-w-0 flex-col", center ? "items-center text-center" : "items-start", className)}>
      {tag ? <TagPill className="mb-8">{tag}</TagPill> : null}
      <BlurText as="h1" id={id} mode="load" text={title} className="max-w-full text-section text-fg lg:max-w-[55.5rem]" />
      {lead ? lead.trim().split(/\s+/).length <= BLUR_LEAD_MAX_WORDS ? <BlurText as="p" mode="load" delay={0.1} text={lead} className={leadClasses} /> : <p className={leadClasses}>{lead}</p> : null}
      {children}
    </header>
  );
}

/**
 * What a listing shows in place of products: nothing to order, nothing matching, or a page past
 * the end. A plain raised card with a hairline, the message, and a way on.
 */
export function Notice({
  icon,
  title,
  description,
  children,
  headingLevel: Heading = "h2",
  className,
}: {
  /** An icon element, such as `<SearchX />`. Decorative. */
  icon?: ReactNode;
  title: string;
  description?: string;
  /** `PillLink`s or `PillButton`s that lead out of the empty state. */
  children?: ReactNode;
  headingLevel?: "h2" | "h3";
  className?: string;
}) {
  return (
    <GlowCard className={cn("flex min-w-0 flex-col items-center px-4 py-12 text-center 2xs:px-6 sm:py-16", className)}>
      {icon ? (
        <span aria-hidden="true" className="mb-6 grid size-12 place-items-center rounded-full border border-hair-gold-soft bg-noir-tile text-gold-bright [&_svg]:size-5">
          {icon}
        </span>
      ) : null}
      <Heading className="max-w-full text-item-title text-fg">{title}</Heading>
      {description ? <p className="mt-3 max-w-[30rem] text-fg-60 break-anywhere">{description}</p> : null}
      {children ? <div className="mt-8 flex w-full flex-col items-stretch gap-3 xs:w-auto xs:flex-row xs:flex-wrap xs:items-center xs:justify-center">{children}</div> : null}
    </GlowCard>
  );
}
