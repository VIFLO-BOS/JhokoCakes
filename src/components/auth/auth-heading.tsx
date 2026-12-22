import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { BlurText } from "@/components/motion/reveal";
import { TagPill } from "@/components/noir/tag-pill";

/**
 * The top of every sign-in page, inside the card: the storefront's tag pill, the page's only h1
 * (it sharpens in once, as the home page's headings do) and a line of help.
 * The h1 is card-title size: the card is 420px wide at most, so the section size would not fit.
 * Beside the photograph (from `lg`) it steps up to the tall card's size so it still leads the page.
 */
export function AuthHeading({ eyebrow, title, children, className }: { eyebrow?: string; title: string; children?: ReactNode; className?: string }) {
  return (
    <header className={cn("mb-6 min-w-0", className)}>
      {eyebrow ? <TagPill>{eyebrow}</TagPill> : null}
      <BlurText as="h1" mode="load" text={title} className={cn("text-card-title lg:text-card-title-lg break-anywhere text-fg", eyebrow && "mt-4")} />
      {children ? <div className="mt-3 text-fg-60">{children}</div> : null}
    </header>
  );
}
