import type { ReactNode } from "react";
import { breadcrumbJsonLd } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { Breadcrumbs } from "@/components/content/breadcrumbs";
import { JsonLd } from "@/components/content/json-ld";
import { BlurText, GlowEnter, Reveal } from "@/components/motion/reveal";
import { TagPill } from "@/components/noir/tag-pill";

export type Crumb = { name: string; href: string };

/** "Home › <page>" for a top-level content page. */
export function pageCrumbs(name: string, href: string): Crumb[] {
  return [
    { name: "Home", href: "/" },
    { name, href },
  ];
}

/** A lead longer than this is shown plainly: a long paragraph sharpening word by word is tiring. */
const BLUR_LEAD_MAX_WORDS = 30;

/** The soft light behind the top of an inner page: the only glow a page header has. Decorative. */
export function TopGlow({ className }: { className?: string }) {
  return (
    <GlowEnter className={cn("pointer-events-none absolute inset-x-0 top-0 -z-10 h-[22rem] min-[50.625rem]:h-[30rem]", className)}>
      <div aria-hidden="true" className="size-full bg-[radial-gradient(60%_100%_at_50%_0%,rgb(var(--glow)/0.2),rgb(var(--glow)/0.07)_45%,transparent_78%)]" />
    </GlowEnter>
  );
}

/**
 * The header every inner page shares, in the home page's vocabulary: a quiet breadcrumb (visible
 * and as structured data), the tag pill, the page's one h1 sharpening in word by word, and a lead
 * at 60% white. One soft glow sits behind it. `children` follows the lead (a line of fine print,
 * a row of topic links).
 *
 * - `center` (default): everything centred, as the home page's section headers are.
 * - `left`: left-aligned, for a page that opens straight into a form or a status.
 *
 * Without `crumbs` no breadcrumb is shown (private pages reached by a link in an email).
 */
export function PageIntro({
  crumbs,
  tag,
  title,
  intro,
  children,
  align = "center",
  narrow = false,
  headingId,
  className,
}: {
  crumbs?: Crumb[];
  tag?: string;
  title: string;
  intro?: string;
  children?: ReactNode;
  align?: "center" | "left";
  /** The narrower container (1092px), for reading pages. */
  narrow?: boolean;
  headingId?: string;
  className?: string;
}) {
  const center = align === "center";
  const leadClasses = cn("mt-8 text-lead break-anywhere text-fg-60 min-[50.625rem]:mt-10", center ? "max-w-[42rem]" : "max-w-[36.5rem]");
  return (
    <header className={cn("relative isolate", className)}>
      <TopGlow />
      <div className={cn(narrow ? "container-site-narrow" : "container-site", "pt-4 min-[50.625rem]:pt-8")}>
        {crumbs ? (
          <>
            <JsonLd data={breadcrumbJsonLd(crumbs.map((crumb) => ({ name: crumb.name, path: crumb.href })))} />
            <Breadcrumbs items={crumbs} align={center ? "center" : "start"} />
          </>
        ) : null}
        <div className={cn("flex min-w-0 flex-col", crumbs ? "mt-6 min-[50.625rem]:mt-12" : "mt-10 min-[50.625rem]:mt-16", center ? "items-center text-center" : "items-start")}>
          {tag ? <TagPill className="mb-6 min-[50.625rem]:mb-8">{tag}</TagPill> : null}
          <BlurText as="h1" id={headingId} mode="load" text={title} className="max-w-full text-section text-balance break-anywhere text-fg lg:max-w-[55.5rem]" />
          {intro ? intro.trim().split(/\s+/).length <= BLUR_LEAD_MAX_WORDS ? <BlurText as="p" mode="load" delay={0.2} text={intro} className={leadClasses} /> : <p className={leadClasses}>{intro}</p> : null}
          {children ? (
            <Reveal onLoad y={30} delay={0.4} className={cn("flex w-full min-w-0 flex-col", center ? "items-center" : "items-start")}>
              {children}
            </Reveal>
          ) : null}
        </div>
      </div>
    </header>
  );
}
