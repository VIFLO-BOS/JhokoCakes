import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface EmptyStateProps {
  /** An icon element, e.g. `<ShoppingBag />`. */
  icon?: ReactNode;
  title: string;
  description?: ReactNode;
  /** A button or link that leads out of the empty state. */
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn("flex min-w-0 flex-col items-center rounded-panel border border-dashed border-line-strong px-4 py-10 text-center", className)}>
      {icon ? (
        <div aria-hidden="true" className="mb-4 flex size-12 items-center justify-center rounded-full bg-blush text-espresso [&_svg]:size-5">
          {icon}
        </div>
      ) : null}
      <p className="text-title max-w-full break-anywhere [html:has([data-theme=noir])_&]:text-item-title">{title}</p>
      {description ? <p className="mt-1.5 max-w-sm text-sm text-muted">{description}</p> : null}
      {action ? <div className="mt-5 flex max-w-full flex-col gap-2 2xs:flex-row 2xs:flex-wrap 2xs:justify-center">{action}</div> : null}
    </div>
  );
}
