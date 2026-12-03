import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * "Home › Shop › Cakes › Red velvet". The last item is the current page and is not a link.
 * Items wrap on narrow screens rather than pushing the page sideways.
 */
export function Breadcrumbs({ items, className }: { items: { name: string; href: string }[]; className?: string }) {
  return (
    <nav aria-label="Breadcrumb" className={cn("min-w-0", className)}>
      <ol className="flex min-w-0 flex-wrap items-center gap-x-1 gap-y-0.5 text-sm text-cocoa">
        {items.map((item, index) => {
          const last = index === items.length - 1;
          return (
            <li key={item.href} className="flex min-w-0 items-center gap-1">
              {last ? (
                <span aria-current="page" className="min-w-0 break-anywhere font-medium text-espresso">
                  {item.name}
                </span>
              ) : (
                <>
                  <Link href={item.href} className="inline-flex min-h-11 items-center rounded-sm underline-offset-4 hover:text-espresso hover:underline sm:min-h-0 sm:py-1">
                    {item.name}
                  </Link>
                  <ChevronRight aria-hidden className="size-3.5 shrink-0 text-muted" />
                </>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
