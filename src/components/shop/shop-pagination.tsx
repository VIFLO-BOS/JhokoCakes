import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { clamp, cn } from "@/lib/utils";
import { GoldDot } from "@/components/noir/surface";

/**
 * The listing's pagination as quiet pills: Previous, the page numbers, Next, all real links (so
 * they work before JavaScript and for search engines). `ShopResults` finds them by the
 * navigation's label and turns a click into an in-place change of page.
 * Renders nothing when there is only one page.
 */

/** First, last, and the current page with a neighbour each side; "gap" marks pages left out. */
function pageWindow(page: number, pageCount: number): (number | "gap")[] {
  const wanted = [1, page - 1, page, page + 1, pageCount].filter((candidate) => candidate >= 1 && candidate <= pageCount);
  const pages = [...new Set(wanted)].sort((a, b) => a - b);
  const items: (number | "gap")[] = [];
  let previous = 0;
  for (const current of pages) {
    if (current - previous === 2) items.push(previous + 1);
    else if (current - previous > 2) items.push("gap");
    items.push(current);
    previous = current;
  }
  return items;
}

const pill = "inline-flex min-h-11 items-center justify-center rounded-full border border-hair-16 bg-hair-05 text-base tracking-[-0.01em] text-fg-80 transition-colors duration-200";
/** Icon only below 480px, so both steps and "Page 2 of 9" fit a 250px screen. */
const step = cn(pill, "w-11 shrink-0 gap-1.5 xs:w-auto xs:px-5");

function Step({ href, direction }: { href: string | null; direction: "previous" | "next" }) {
  const content =
    direction === "previous" ? (
      <>
        <ChevronLeft aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.75} />
        <span className="sr-only xs:not-sr-only">Previous</span>
      </>
    ) : (
      <>
        <span className="sr-only xs:not-sr-only">Next</span>
        <ChevronRight aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.75} />
      </>
    );

  // No page that way: shown dimmed so the row keeps its shape, and left out of the tab order and the reading order.
  if (href === null) {
    return (
      <span aria-hidden="true" className={cn(step, "cursor-not-allowed opacity-40")}>
        {content}
      </span>
    );
  }
  return (
    <Link href={href} rel={direction === "previous" ? "prev" : "next"} className={cn(step, "hover:border-gold-shade hover:text-fg")}>
      {content}
    </Link>
  );
}

export function ShopPagination({ page, pageCount, makeHref, className }: { page: number; pageCount: number; makeHref: (page: number) => string; className?: string }) {
  if (pageCount <= 1) return null;
  const current = clamp(Math.trunc(page), 1, pageCount);

  return (
    <nav aria-label="Pagination" className={cn("flex min-w-0 items-center justify-between gap-2", className)}>
      <Step direction="previous" href={current > 1 ? makeHref(current - 1) : null} />

      <p className="min-w-0 text-center text-fg-80 sm:hidden">
        Page {current} of {pageCount}
      </p>

      <ol className="hidden min-w-0 items-center gap-1.5 sm:flex">
        {pageWindow(current, pageCount).map((item, index) =>
          item === "gap" ? (
            <li key={`gap-${index}`} aria-hidden="true" className="px-1 text-fg-60">
              …
            </li>
          ) : (
            <li key={item}>
              {/* The current page: a gold hairline with a lighter fill, a heavier figure, and the navigation's dot under it. */}
              <Link
                href={makeHref(item)}
                aria-label={`Page ${item}`}
                aria-current={item === current ? "page" : undefined}
                className={cn(pill, "relative w-11 tabular-nums", item === current ? "border-hair-gold bg-noir-tile font-medium text-fg" : "hover:border-gold-shade hover:text-fg")}
              >
                {item}
                {item === current ? <GoldDot size={4} className="absolute bottom-1 left-1/2 -translate-x-1/2" /> : null}
              </Link>
            </li>
          ),
        )}
      </ol>

      <Step direction="next" href={current < pageCount ? makeHref(current + 1) : null} />
    </nav>
  );
}
