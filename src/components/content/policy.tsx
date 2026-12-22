import { dateKeyAt, formatInstant } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { withoutStarterNote } from "@/modules/content/policy-template";
import { Markdown } from "@/components/data/markdown";

const HEADING_LINE = /^(#{1,3})(?=[ \t])/gm;

/**
 * Policy text is restricted Markdown (see `Markdown`), which renders `#` as h2, `##` as h3 and `###` as h4.
 * Staff may start their sections at any of those levels. This shifts every heading so the document's
 * top level lands where the page needs it (h2 directly under the page's h1, or h3 inside a section),
 * keeping the outline in order whatever the author chose.
 */
export function normaliseHeadings(source: string, top: "h2" | "h3"): string {
  const levels = [...source.matchAll(HEADING_LINE)].map((match) => (match[1] ?? "").length);
  if (levels.length === 0) return source;
  const shift = (top === "h2" ? 1 : 2) - Math.min(...levels);
  if (shift === 0) return source;
  return source.replace(HEADING_LINE, (hashes) => "#".repeat(Math.min(3, Math.max(1, hashes.length + shift))));
}

/**
 * The storefront dress of a policy: 80% white on a 1.6 line, headings in the display face, links
 * that turn gold. Written as descendant rules because `Markdown` is shared with the dashboard and
 * sets its own (light) heading styles.
 */
const NOIR_TEXT = cn(
  "gap-5 leading-[1.6] text-fg-80",
  "[&_h2]:mt-8 [&_h2]:text-card-title [&_h2]:text-fg [&_h3]:mt-4 [&_h3]:text-item-title [&_h3]:text-fg [&_h4]:mt-2 [&_h4]:font-medium [&_h4]:text-fg",
  "[&_a]:text-fg [&_a]:decoration-hair-35 [&_a:hover]:text-gold-bright [&_a:hover]:decoration-gold-bright [&_strong]:text-fg",
);

/**
 * A policy document whose top-level headings render as `top` (h2 by default), at a 68 character
 * measure. The staff-only starter note that older seeded policies carry in their text is left out
 * (see `withoutStarterNote`). `tone="noir"` is for the storefront; the dashboard preview leaves it out.
 */
export function PolicyBody({ source, top = "h2", tone, className }: { source: string; top?: "h2" | "h3"; tone?: "noir"; className?: string }) {
  return <Markdown source={normaliseHeadings(withoutStarterNote(source), top)} className={cn("max-w-[68ch]", tone === "noir" && NOIR_TEXT, className)} />;
}

/** "Last updated 1 Dec 2026", from when staff last published the document. Storefront only: it is set in the dark page's colours. */
export function LastUpdated({ at, className }: { at: Date | null; className?: string }) {
  if (!at) return null;
  return (
    <p className={cn("text-sm text-fg-60", className)}>
      Last updated <time dateTime={dateKeyAt(at)}>{formatInstant(at, "date")}</time>
    </p>
  );
}
