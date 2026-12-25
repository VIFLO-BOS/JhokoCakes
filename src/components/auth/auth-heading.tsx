import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { BlurText } from "@/components/motion/reveal";

/**
 * The top of every sign-in page, inside the card: the page's only h1 (it sharpens in once, as the
 * home page's headings do) and a line of help. Kept short, so the whole card fits on one screen.
 */
export function AuthHeading({ title, children, className }: { title: string; children?: ReactNode; className?: string }) {
  return (
    <header className={cn("mb-5 min-w-0", className)}>
      <BlurText as="h1" mode="load" text={title} className="text-card-title break-anywhere text-fg" />
      {children ? <div className="mt-2 text-fg-60">{children}</div> : null}
    </header>
  );
}
