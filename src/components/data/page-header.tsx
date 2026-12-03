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
}

/** The heading block of an account or admin page. Holds the page's only `h1`. */
export function PageHeader({ title, description, eyebrow, actions, backHref, backLabel = "Back", className }: PageHeaderProps) {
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
          {eyebrow ? <p className="text-eyebrow mb-2 text-champagne-ink">{eyebrow}</p> : null}
          <h1 className="text-h2 break-anywhere">{title}</h1>
          {description ? <p className="mt-2 max-w-2xl text-cocoa">{description}</p> : null}
        </div>
        {actions ? <div className="flex min-w-0 flex-col gap-2 2xs:flex-row 2xs:flex-wrap sm:shrink-0 sm:justify-end">{actions}</div> : null}
      </div>
    </header>
  );
}
