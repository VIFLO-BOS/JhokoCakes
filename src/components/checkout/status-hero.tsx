import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { FLOW_PAGE_NARROW } from "@/components/checkout/styles";
import { BlurText } from "@/components/motion/reveal";
import { TagPill } from "@/components/noir/tag-pill";

/**
 * The top of a page that reports where something stands: a round status icon, a tag pill (the
 * order number, for example), the page's one `h1`, and a sentence or two. Used by the
 * confirmation, payment, tracking, quotation and request pages, and by their "link not valid"
 * and error states. The status is always said in words; the icon and its colour only repeat it.
 */

export type StatusTone = "success" | "warning" | "danger" | "info" | "neutral";

/** The status colours on their 14% tints (set for dark pages in the noir scope). */
const TONES: Record<StatusTone, string> = {
  success: "border-success/30 bg-success-soft text-success",
  warning: "border-warning/30 bg-warning-soft text-warning",
  danger: "border-danger/30 bg-danger-soft text-danger",
  info: "border-info/30 bg-info-soft text-info",
  neutral: "border-hair-16 bg-noir-tile text-fg-80",
};

export function StatusHero({
  tone,
  icon,
  eyebrow,
  title,
  children,
  className,
}: {
  tone: StatusTone;
  icon: ReactNode;
  eyebrow?: string;
  title: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex min-w-0 flex-col items-start gap-5", className)}>
      <div className="flex max-w-full flex-wrap items-center gap-3">
        <span aria-hidden className={cn("no-print grid size-12 shrink-0 place-items-center rounded-full border [&_svg]:size-6", TONES[tone])}>
          {icon}
        </span>
        {eyebrow ? <TagPill>{eyebrow}</TagPill> : null}
      </div>
      <div className="max-w-full min-w-0">
        <BlurText as="h1" mode="load" text={title} className="text-section break-anywhere text-fg" />
        {children ? <div className="text-lead mt-4 max-w-[60ch] text-fg-60">{children}</div> : null}
      </div>
    </header>
  );
}

/** A whole page that is only a status: a link that does not work, a closed quotation, an error. */
export function StatusPage({
  tone,
  icon,
  eyebrow,
  title,
  children,
  actions,
  footer,
}: {
  tone: StatusTone;
  icon: ReactNode;
  eyebrow?: string;
  title: string;
  children?: ReactNode;
  /** Buttons or links. Pill buttons stack full-width below 480px by themselves. */
  actions?: ReactNode;
  /** Anything below the actions: a summary, a contact block. */
  footer?: ReactNode;
}) {
  return (
    <div className={FLOW_PAGE_NARROW}>
      <StatusHero tone={tone} icon={icon} eyebrow={eyebrow} title={title}>
        {children}
      </StatusHero>
      {actions ? <div className="mt-8 flex flex-col gap-3 xs:flex-row xs:flex-wrap">{actions}</div> : null}
      {footer ? <div className="mt-10">{footer}</div> : null}
    </div>
  );
}
