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
 * A policy document whose top-level headings render as `top` (h2 by default). The staff-only starter
 * note that older seeded policies carry in their text is left out (see `withoutStarterNote`).
 */
export function PolicyBody({ source, top = "h2", className }: { source: string; top?: "h2" | "h3"; className?: string }) {
  return <Markdown source={normaliseHeadings(withoutStarterNote(source), top)} className={cn("max-w-[68ch]", className)} />;
}

/** "Last updated 1 Dec 2026", from when staff last published the document. */
export function LastUpdated({ at, className }: { at: Date | null; className?: string }) {
  if (!at) return null;
  return (
    <p className={cn("text-sm text-muted", className)}>
      Last updated <time dateTime={dateKeyAt(at)}>{formatInstant(at, "date")}</time>
    </p>
  );
}
