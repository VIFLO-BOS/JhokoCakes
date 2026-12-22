import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  eyebrow?: ReactNode;
  /** Buttons for the page's main actions. */
  actions?: ReactNode;
  backHref?: string;
  backLabel?: string;
  className?: string;
  /** Extra classes for the `h1`, for example `text-section` on a noir page that wants the larger heading. */
  titleClassName?: string;
}

/**
 * The heading block of an account or admin page. Holds the page's only `h1`.
 *
 * Inside the noir scope it takes the storefront's header: the eyebrow is drawn as a tag pill, the
 * heading uses `text-panel` and the description is a lead at 60% white. Admin keeps the older look.
 */
export function PageHeader({ title, description, eyebrow, actions, backHref, backLabel = "Back", className, titleClassName }: PageHeaderProps) {
  return (
    <header className={cn("mb-6 flex min-w-0 flex-col gap-3 sm:mb-8", className)}>
      {backHref ? (
        <Link
          href={backHref}
          className="-my-1 inline-flex min-h-11 w-fit max-w-full items-center gap-1.5 text-sm font-medium text-cocoa transition-colors duration-150 ease-brand hover:text-espresso"
        >
          <ArrowLeft aria-hidden="true" className="size-4 shrink-0" />
          <span className="min-w-0 break-anywhere">{backLabel}</span>
        </Link>
      ) : null}
      <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
        <div className="min-w-0">
          {eyebrow ? (
            // The tag pill's own classes win over the eyebrow's inside the noir scope; the wrapper span keeps a long label wrapping inside the pill.
            <p className="text-eyebrow mb-2 text-champagne-ink [html:has([data-theme=noir])_&]:tag-pill [html:has([data-theme=noir])_&]:mb-4">
              <span className="min-w-0 break-anywhere">{eyebrow}</span>
            </p>
          ) : null}
          {/* text-h2 stays outside cn(): the noir class beside it would otherwise be merged with it. */}
          <h1 className={`text-h2 [html:has([data-theme=noir])_&]:text-panel ${cn("break-anywhere", titleClassName)}`}>{title}</h1>
          {description ? <p className="mt-2 max-w-2xl text-cocoa [html:has([data-theme=noir])_&]:text-lead [html:has([data-theme=noir])_&]:text-fg-60">{description}</p> : null}
        </div>
        {actions ? <div className="flex min-w-0 flex-col gap-2 2xs:flex-row 2xs:flex-wrap sm:shrink-0 sm:justify-end">{actions}</div> : null}
      </div>
    </header>
  );
}
