import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The one heading pattern used by every public section: a small label between two hairline
 * rules, then a serif heading, then optional supporting text.
 */

type Props = {
  eyebrow?: string;
  heading: ReactNode;
  body?: ReactNode;
  /** Heading level for the document outline. The visual size stays the same. */
  as?: "h1" | "h2" | "h3";
  size?: "h1" | "h2" | "h3";
  align?: "center" | "left";
  /** Use on deep-brown sections. */
  tone?: "light" | "dark";
  id?: string;
  className?: string;
};

export function SectionHeading({ eyebrow, heading, body, as: Tag = "h2", size = "h2", align = "center", tone = "light", id, className }: Props) {
  const dark = tone === "dark";
  const rule = cn("h-px min-w-4 flex-1", dark ? "bg-ivory/25" : "bg-line-strong");
  return (
    <div className={cn("flex flex-col gap-4 sm:gap-5", align === "center" ? "items-center text-center" : "items-start text-left", className)}>
      {eyebrow ? (
        <div className={cn("flex w-full items-center gap-3 sm:gap-5", align === "left" && "max-w-md")}>
          {align === "center" ? <span aria-hidden className={rule} /> : null}
          <p className={cn("text-eyebrow shrink-0", dark ? "text-champagne" : "text-champagne-ink")}>{eyebrow}</p>
          <span aria-hidden className={rule} />
        </div>
      ) : null}
      <Tag id={id} className={cn(size === "h1" ? "text-h1" : size === "h3" ? "text-h3" : "text-h2", "max-w-[22ch]", dark ? "text-ivory" : "text-espresso")}>
        {heading}
      </Tag>
      {body ? <div className={cn("text-body-lg max-w-[58ch]", dark ? "text-ivory/80" : "text-cocoa")}>{body}</div> : null}
    </div>
  );
}
