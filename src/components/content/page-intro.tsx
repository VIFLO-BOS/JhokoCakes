import type { ReactNode } from "react";
import { breadcrumbJsonLd } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { Breadcrumbs } from "@/components/content/breadcrumbs";
import { JsonLd } from "@/components/content/json-ld";

export type Crumb = { name: string; href: string };

/** "Home › <page>" for a top-level content page. */
export function pageCrumbs(name: string, href: string): Crumb[] {
  return [
    { name: "Home", href: "/" },
    { name, href },
  ];
}

/**
 * The opening of a content page: breadcrumbs (visible and as structured data), an eyebrow,
 * the page's one h1 and a short introduction. `children` sits under the introduction.
 */
export function PageIntro({
  crumbs,
  eyebrow,
  title,
  intro,
  children,
  narrow = false,
  className,
}: {
  crumbs: Crumb[];
  eyebrow?: string;
  title: string;
  intro?: ReactNode;
  children?: ReactNode;
  /** Matches the narrow reading column of policy pages. */
  narrow?: boolean;
  className?: string;
}) {
  return (
    <div className={cn(narrow ? "container-narrow" : "container-page", "pt-4 sm:pt-8", className)}>
      <JsonLd data={breadcrumbJsonLd(crumbs.map((crumb) => ({ name: crumb.name, path: crumb.href })))} />
      <Breadcrumbs items={crumbs} />
      <div className="mt-6 max-w-3xl sm:mt-10">
        {eyebrow ? <p className="text-eyebrow text-champagne-ink">{eyebrow}</p> : null}
        <h1 className={cn("text-h1 text-espresso break-anywhere", eyebrow && "mt-4")}>{title}</h1>
        {intro ? <div className="text-body-lg mt-5 max-w-[60ch] text-cocoa">{intro}</div> : null}
        {children}
      </div>
    </div>
  );
}
