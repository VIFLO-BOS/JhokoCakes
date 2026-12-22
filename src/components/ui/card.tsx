import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The dashboard surface: white, hairline border, 16px corners. Product cards live in `components/product`. */
export function Panel({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("min-w-0 rounded-panel border border-line bg-white p-4 sm:p-6", className)} {...props} />;
}

export interface PanelHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  /** A button or link; it drops under the title when the two do not fit on one line. */
  action?: ReactNode;
  /** Heading level for the title. Use "h3" when the panel sits under an `h2`. */
  as?: "h2" | "h3";
  className?: string;
}

export function PanelHeader({ title, description, action, as: Heading = "h2", className }: PanelHeaderProps) {
  return (
    <div className={cn("mb-4 flex min-w-0 flex-wrap items-start justify-between gap-x-4 gap-y-3", className)}>
      <div className="min-w-0 flex-1 basis-40">
        <Heading className="text-title break-anywhere [html:has([data-theme=noir])_&]:text-item-title">{title}</Heading>
        {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
      </div>
      {action ? <div className="flex max-w-full shrink-0 flex-wrap gap-2">{action}</div> : null}
    </div>
  );
}

export function PanelBody({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("min-w-0", className)} {...props} />;
}
