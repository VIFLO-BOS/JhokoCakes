import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The top of a page that reports where something stands: a round status icon, an eyebrow, the
 * page's one `h1`, and a sentence or two. Used by the confirmation, payment, tracking, quotation
 * and request pages, and by their "link not valid" and error states.
 */

export type StatusTone = "success" | "warning" | "danger" | "info" | "neutral";

const TONES: Record<StatusTone, string> = {
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  info: "bg-info-soft text-info",
  neutral: "bg-ivory-deep text-cocoa",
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
    <header className={cn("flex flex-col items-start gap-4", className)}>
      <span aria-hidden className={cn("grid size-14 shrink-0 place-items-center rounded-full [&_svg]:size-7", TONES[tone])}>
        {icon}
      </span>
      <div className="min-w-0 max-w-full">
        {eyebrow ? <p className="text-eyebrow break-anywhere text-champagne-ink">{eyebrow}</p> : null}
        <h1 className={cn("text-h1 break-anywhere", eyebrow && "mt-2")}>{title}</h1>
        {children ? <div className="text-body-lg mt-3 max-w-[60ch] text-cocoa">{children}</div> : null}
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
  /** Buttons or links. They stack full-width below 320px. */
  actions?: ReactNode;
  /** Anything below the actions: a summary, a contact block. */
  footer?: ReactNode;
}) {
  return (
    <div className="container-narrow py-10 sm:py-16">
      <StatusHero tone={tone} icon={icon} eyebrow={eyebrow} title={title}>
        {children}
      </StatusHero>
      {actions ? <div className="mt-8 flex flex-col gap-2 2xs:flex-row 2xs:flex-wrap">{actions}</div> : null}
      {footer ? <div className="mt-10">{footer}</div> : null}
    </div>
  );
}
