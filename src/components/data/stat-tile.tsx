import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type StatTone = "neutral" | "success" | "warning" | "danger" | "info";

const hintTones: Record<StatTone, string> = {
  neutral: "text-muted",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  info: "text-info",
};

export interface StatTileProps {
  label: string;
  /** The figure: a number, a `<Money>`, a short phrase. */
  value: ReactNode;
  hint?: ReactNode;
  /** Colours the hint: "warning" for something that needs attention, "success" for good news. */
  tone?: StatTone;
  /** Makes the whole tile a link, e.g. to the list the figure counts. */
  href?: string;
  className?: string;
}

/** One figure with its label. Sizes its type to the tile's own width, so it works in any grid. */
export function StatTile({ label, value, hint, tone = "neutral", href, className }: StatTileProps) {
  const classes = cn("@container block min-w-0 rounded-panel border border-line bg-white p-4", className);
  const body = (
    <>
      <div className="flex min-w-0 items-start justify-between gap-2">
        <p className="text-eyebrow min-w-0 break-anywhere text-muted">{label}</p>
        {href ? <ArrowUpRight aria-hidden="true" className="size-4 shrink-0 text-muted" /> : null}
      </div>
      <div className="mt-2 text-xl leading-tight font-semibold break-anywhere text-espresso tabular-nums @[11rem]:text-2xl @[16rem]:text-3xl">{value}</div>
      {hint ? <div className={cn("mt-1 text-sm", hintTones[tone])}>{hint}</div> : null}
    </>
  );

  if (href) {
    return (
      <Link href={href} className={cn(classes, "transition-colors duration-150 ease-brand hover:border-line-strong")}>
        {body}
      </Link>
    );
  }
  return <div className={classes}>{body}</div>;
}
