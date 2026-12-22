import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * "Home › Shop › Cakes › Red velvet", set quietly above a page's header. The last item is the
 * current page and is not a link. Items wrap on narrow screens rather than pushing the page
 * sideways. `align="center"` centres the row over a centred header.
 */
export function Breadcrumbs({ items, align = "start", className }: { items: { name: string; href: string }[]; align?: "start" | "center"; className?: string }) {
  return (
    <nav aria-label="Breadcrumb" className={cn("min-w-0", className)}>
      <ol className={cn("flex min-w-0 flex-wrap items-center gap-x-1.5 text-sm text-fg-60", align === "center" && "justify-center")}>
        {items.map((item, index) => {
          const last = index === items.length - 1;
          return (
            <li key={item.href} className="flex min-w-0 items-center gap-1.5">
              {last ? (
                <span aria-current="page" className="min-w-0 break-anywhere text-fg-80">
                  {item.name}
                </span>
              ) : (
                <>
                  <Link href={item.href} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[4px] transition-colors duration-200 hover:text-gold-bright">
                    {item.name}
                  </Link>
                  <ChevronRight aria-hidden="true" focusable="false" strokeWidth={1.5} className="size-3.5 shrink-0 text-fg-45" />
                </>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
