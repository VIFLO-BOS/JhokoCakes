import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { DefinitionButton } from "@/components/admin/overview/definition-button";

export type FigureTone = "neutral" | "success" | "warning" | "danger" | "info";

const hintTones: Record<FigureTone, string> = {
  neutral: "text-muted",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  info: "text-info",
};

export interface FigureTileProps {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: FigureTone;
  /** The written definition, shown from the "i" button. */
  definition?: string;
  /** Makes the tile open this address (the label is the link, stretched over the tile). */
  href?: string;
  className?: string;
}

/**
 * One overview figure, styled like `StatTile`, with its written definition one tap away.
 * Type sizes follow the tile's own width, so it works in any grid.
 */
export function FigureTile({ label, value, hint, tone = "neutral", definition, href, className }: FigureTileProps) {
  return (
    <div className={cn("@container relative flex min-w-0 flex-col rounded-panel border border-line bg-white p-4", href && "transition-colors duration-150 ease-brand hover:border-line-strong", className)}>
      <div className="flex min-w-0 items-start justify-between gap-2">
        {href ? (
          <Link href={href} className="text-eyebrow min-w-0 break-anywhere text-muted after:absolute after:inset-0 after:rounded-panel hover:text-espresso">
            {label}
            <ArrowUpRight aria-hidden="true" className="ml-1 inline size-3.5 align-[-2px]" />
          </Link>
        ) : (
          <p className="text-eyebrow min-w-0 break-anywhere text-muted">{label}</p>
        )}
        {definition ? <DefinitionButton figure={label} definition={definition} /> : null}
      </div>
      <div className="mt-2 text-xl leading-tight font-semibold break-anywhere text-espresso tabular-nums @[11rem]:text-2xl @[16rem]:text-3xl">{value}</div>
      {hint ? <div className={cn("mt-1 text-sm break-anywhere", hintTones[tone])}>{hint}</div> : null}
    </div>
  );
}
