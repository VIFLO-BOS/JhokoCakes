import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * A section's label: a dark pill with a small round gold dot on each side of the text (the dots
 * are drawn by the `tag-pill` class). Sentence case, a word or two. It may wrap to two lines on a
 * narrow screen and never grows wider than its container.
 */
export function TagPill({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn("tag-pill", className)}>
      <span className="min-w-0 break-anywhere">{children}</span>
    </span>
  );
}
