import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { BlurText } from "@/components/motion/reveal";
import { TagPill } from "@/components/noir/tag-pill";

/**
 * The top of a purchase-flow page: the storefront's tag pill, the page's one `h1` and a short
 * lead, left-aligned and with no backdrop (these pages stay quiet). `aside` sits at the far
 * right of the heading row from 640px: an item count, for example.
 */
export function FlowHeader({ tag, title, lead, aside, className }: { tag: string; title: string; lead?: ReactNode; aside?: ReactNode; className?: string }) {
  return (
    <header className={cn("min-w-0", className)}>
      <TagPill>{tag}</TagPill>
      <div className="mt-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <BlurText as="h1" mode="load" text={title} className="text-section min-w-0 text-fg" />
        {aside ? <div className="text-lead text-fg-60">{aside}</div> : null}
      </div>
      {lead ? <p className="text-lead mt-4 max-w-[36.5rem] text-fg-60">{lead}</p> : null}
    </header>
  );
}
