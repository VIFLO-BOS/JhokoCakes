import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The top of every sign-in page: a small eyebrow, the page's only h1, and a line of help. */
export function AuthHeading({ eyebrow, title, children, className }: { eyebrow?: string; title: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <div className={cn("mb-7 min-w-0", className)}>
      {eyebrow ? <p className="text-eyebrow mb-3 text-champagne-ink">{eyebrow}</p> : null}
      <h1 className="text-h1 break-anywhere">{title}</h1>
      {children ? <div className="mt-3 text-cocoa">{children}</div> : null}
    </div>
  );
}
