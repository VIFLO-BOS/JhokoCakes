import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface DefinitionItem {
  label: string;
  value: ReactNode;
}

export interface DefinitionListProps {
  items: readonly DefinitionItem[];
  /** Two columns of items from 640px. */
  columns?: 1 | 2;
  className?: string;
}

/** Label / value pairs. Each label sits above its value below 320px and beside it from there up. */
export function DefinitionList({ items, columns = 1, className }: DefinitionListProps) {
  return (
    <dl className={cn("grid min-w-0", columns === 2 && "sm:grid-cols-2 sm:gap-x-8", className)}>
      {items.map((item, index) => (
        <div
          key={`${index}-${item.label}`}
          className={cn(
            "grid min-w-0 gap-0.5 border-b border-line py-3 2xs:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] 2xs:gap-4",
            columns === 1 && "first:pt-0 last:border-b-0 last:pb-0",
          )}
        >
          <dt className="text-sm text-muted">{item.label}</dt>
          <dd className="min-w-0 text-sm break-anywhere text-espresso">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
