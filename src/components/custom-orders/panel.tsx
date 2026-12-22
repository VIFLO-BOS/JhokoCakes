import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * A titled panel on the dark storefront: the raised card with a hairline, and a warm glow at its
 * foot when `glow` is set (one panel per page at most: the one that carries the money or the next step).
 * Used by the request and quotation pages.
 */
export function Panel({ title, id, action, glow = false, children, className }: { title: string; id?: string; action?: ReactNode; glow?: boolean; children: ReactNode; className?: string }) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-title` : undefined} aria-label={id ? undefined : title} className={cn("card-noir min-w-0 scroll-mt-24 p-4 2xs:p-6 min-[50.625rem]:p-8", glow && "glow-foot", className)}>
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <h2 id={id ? `${id}-title` : undefined} className="text-item-title break-anywhere text-fg">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}
