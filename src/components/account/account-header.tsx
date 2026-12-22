import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { BlurText } from "@/components/motion/reveal";
import { TagPill } from "@/components/noir/tag-pill";

/**
 * The top of an account page, in the home page's vocabulary: an optional way back, the tag pill,
 * the page's one `h1` (sharpening in word by word, as the home headings do) and a short lead at
 * 60% white. No backdrop: the account stays calm and flat. `actions` sit at the right of the
 * heading from 640px and below it before that.
 */
export function AccountHeader({
  tag = "Your account",
  title,
  lead,
  actions,
  back,
  className,
}: {
  tag?: string;
  title: string;
  lead?: ReactNode;
  actions?: ReactNode;
  back?: { href: string; label: string };
  className?: string;
}) {
  return (
    <header className={cn("mb-8 min-w-0 min-[50.625rem]:mb-10", className)}>
      {back ? (
        <Link href={back.href} className="-mt-2 mb-3 flex min-h-11 w-fit max-w-full items-center gap-1.5 text-fg-60 transition-colors duration-200 hover:text-gold-bright">
          <ArrowLeft aria-hidden="true" className="size-4 shrink-0" />
          <span className="min-w-0 break-anywhere">{back.label}</span>
        </Link>
      ) : null}
      <TagPill>{tag}</TagPill>
      <div className="mt-5 flex min-w-0 flex-col gap-5 sm:flex-row sm:items-end sm:justify-between sm:gap-8">
        <div className="min-w-0">
          <BlurText as="h1" mode="load" text={title} className="text-section break-anywhere text-fg" />
          {lead ? <p className="text-lead mt-4 max-w-[36.5rem] text-fg-60">{lead}</p> : null}
        </div>
        {actions ? <div className="flex min-w-0 flex-col gap-2 xs:flex-row xs:flex-wrap sm:shrink-0 sm:justify-end">{actions}</div> : null}
      </div>
    </header>
  );
}

/** Classes shared by the account pages, matching the purchase flow's calm panels. */
/** A raised panel with a hairline. */
export const ACCOUNT_PANEL = "card-noir min-w-0 p-4 2xs:p-5 sm:p-7";
/** A well inside a panel: a row that opens a record, a shortcut. 8px corners. */
export const ACCOUNT_WELL = "rounded-lg border border-hair-10 bg-noir-sunken";
/** A link inside a sentence. */
export const ACCOUNT_TEXT_LINK = "font-medium text-fg underline decoration-hair-35 underline-offset-4 transition-colors duration-200 hover:text-gold-bright hover:decoration-gold-bright";
/** A small note under a block: a count, a limit. */
export const ACCOUNT_NOTE = "text-sm text-fg-60";
