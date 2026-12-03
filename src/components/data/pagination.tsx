import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { clamp, cn } from "@/lib/utils";

export interface PaginationProps {
  /** The current page, starting at 1. */
  page: number;
  pageCount: number;
  makeHref: (page: number) => string;
  className?: string;
}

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

/** Icon-only below 480px so both steps and "Page 2 of 9" fit a 250px screen. */
const stepClasses = cn(buttonVariants({ variant: "secondary" }), "w-11 px-0 xs:w-auto xs:px-5");

function Step({ href, direction }: { href: string | null; direction: "previous" | "next" }) {
  const content =
    direction === "previous" ? (
      <>
        <ChevronLeft aria-hidden="true" />
        <span className="sr-only xs:not-sr-only">Previous</span>
      </>
    ) : (
      <>
        <span className="sr-only xs:not-sr-only">Next</span>
        <ChevronRight aria-hidden="true" />
      </>
    );

  if (href === null) {
    return (
      <span aria-hidden="true" className={cn(stepClasses, "cursor-not-allowed opacity-50")}>
        {content}
      </span>
    );
  }
  return (
    <Link href={href} rel={direction === "previous" ? "prev" : "next"} className={stepClasses}>
      {content}
    </Link>
  );
}

/** Previous / page numbers / Next as real links. Renders nothing when there is only one page. */
export function Pagination({ page, pageCount, makeHref, className }: PaginationProps) {
  if (pageCount <= 1) return null;
  const current = clamp(Math.trunc(page), 1, pageCount);

  return (
    <nav aria-label="Pagination" className={cn("flex min-w-0 items-center justify-between gap-2", className)}>
      <Step direction="previous" href={current > 1 ? makeHref(current - 1) : null} />

      <p className="min-w-0 text-center text-sm text-cocoa sm:hidden">
        Page {current} of {pageCount}
      </p>

      <ol className="hidden min-w-0 items-center gap-1 sm:flex">
        {pageWindow(current, pageCount).map((item, index) =>
          item === "gap" ? (
            <li key={`gap-${index}`} aria-hidden="true" className="px-1 text-muted">
              …
            </li>
          ) : (
            <li key={item}>
              <Link
                href={makeHref(item)}
                aria-label={`Page ${item}`}
                aria-current={item === current ? "page" : undefined}
                className="inline-flex size-11 items-center justify-center rounded-full text-sm font-medium text-cocoa tabular-nums transition-colors duration-150 ease-brand hover:bg-ivory-deep aria-[current=page]:bg-deep aria-[current=page]:text-ivory"
              >
                {item}
              </Link>
            </li>
          ),
        )}
      </ol>

      <Step direction="next" href={current < pageCount ? makeHref(current + 1) : null} />
    </nav>
  );
}
