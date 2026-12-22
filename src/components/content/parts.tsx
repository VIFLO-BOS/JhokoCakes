import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { TopGlow } from "@/components/content/page-intro";
import { BlurText, Reveal } from "@/components/motion/reveal";
import { TagPill } from "@/components/noir/tag-pill";

/** Small pieces the content and custom-order pages share, all on the dark storefront surfaces. */

/** A text link inside a sentence or a list: white, underlined with a hairline, gold when pointed at. */
export const inlineLink = "rounded-[4px] font-medium text-fg underline decoration-hair-35 underline-offset-4 transition-colors duration-200 hover:text-gold-bright hover:decoration-gold-bright";

/** Marks seeded placeholder content (sample photographs, zones, pickup points) until staff replace it. */
export function SampleChip({ className }: { className?: string }) {
  return <span className={cn("inline-flex min-h-7 shrink-0 items-center rounded-full border border-hair-16 bg-noir/70 px-3 text-sm text-fg-80", className)}>Sample</span>;
}

/** A line icon in a small dark tile with a gold rim: the mark at the top of a fact card. */
export function IconTile({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("grid size-11 shrink-0 place-items-center rounded-xl border border-hair-gold-soft bg-noir-tile text-gold-bright [&_svg]:size-5", className)}>
      {children}
    </span>
  );
}

/** The step number in a small gold disc (12px text would be too small, so the disc is 28px with 14px figures). */
export function StepDisc({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-7 shrink-0 place-items-center rounded-full bg-[linear-gradient(180deg,var(--color-gold-hi)_0%,var(--color-gold-bright)_34%,var(--color-gold)_62%,var(--color-gold-shade)_100%)] font-display text-sm leading-none font-semibold text-gold-ink",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** What a list shows when it has nothing: a dashed outline with a short explanation and a way on. */
export function EmptyNote({ icon, title, description, action, className }: { icon?: ReactNode; title: string; description?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col items-center rounded-2xl border border-dashed border-hair-16 px-4 py-12 text-center", className)}>
      {icon ? <IconTile className="mb-5">{icon}</IconTile> : null}
      <p className="text-item-title max-w-full break-anywhere text-fg">{title}</p>
      {description ? <p className="mt-3 max-w-[30rem] text-fg-60">{description}</p> : null}
      {action ? <div className="mt-7 flex w-full max-w-full flex-col items-stretch gap-3 xs:w-auto xs:flex-row xs:flex-wrap xs:justify-center">{action}</div> : null}
    </div>
  );
}

/**
 * A whole page that is only a status: a link that does not work, an error, a page that is not
 * there. The tag pill, the page's one h1, a sentence or two, then the buttons (pass `PillLink`s
 * or `PillButton`s, one of them gold at most) and anything that follows.
 */
export function StatusScreen({ tag, title, children, actions, footer, headingId }: { tag?: string; title: string; children?: ReactNode; actions?: ReactNode; footer?: ReactNode; headingId?: string }) {
  return (
    <section aria-labelledby={headingId} className="relative isolate">
      <TopGlow />
      <div className="container-site-narrow flex min-w-0 flex-col items-center pt-16 pb-10 text-center min-[50.625rem]:pt-24">
        {tag ? <TagPill className="mb-6 min-[50.625rem]:mb-8">{tag}</TagPill> : null}
        <BlurText as="h1" id={headingId} mode="load" text={title} className="max-w-full text-section text-balance break-anywhere text-fg lg:max-w-[50rem]" />
        {children ? (
          <Reveal onLoad y={30} delay={0.2} className="mt-8 flex max-w-[42rem] flex-col gap-4 text-lead break-anywhere text-fg-60 min-[50.625rem]:mt-10">
            {children}
          </Reveal>
        ) : null}
        {actions ? (
          <Reveal onLoad y={30} delay={0.35} className="mt-10 flex w-full flex-col items-stretch gap-4 xs:w-auto xs:flex-row xs:flex-wrap xs:justify-center">
            {actions}
          </Reveal>
        ) : null}
        {footer ? (
          <Reveal onLoad y={30} delay={0.5} className="mt-12 w-full max-w-[36rem] text-left">
            {footer}
          </Reveal>
        ) : null}
      </div>
    </section>
  );
}
