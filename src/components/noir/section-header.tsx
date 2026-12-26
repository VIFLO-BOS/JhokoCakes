import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { BlurText, Reveal } from "@/components/motion/reveal";
import { TagPill } from "@/components/noir/tag-pill";

/** Leads longer than this are shown plainly: a long paragraph sharpening word by word is tiring. */
const BLUR_LEAD_MAX_WORDS = 30;

/**
 * The header every storefront section shares: tag pill, heading, lead, and an optional action.
 * The spacing is the template's: 32px from tag to heading, 40px from heading to lead.
 *
 * - `center`: everything centred, the action 60px under the lead (40px below 810px).
 * - `split`: left-aligned; from 810px (where the template leaves its phone layout) the action sits
 *   at the far right, level with the lead.
 * - `left`: left-aligned, the action under the lead (for a narrow column, such as the FAQ's).
 *   Below 810px its lead is the template's left-aligned phone lead: 20px on 24px, medium, 80% white.
 *
 * The heading is the section's `h2` and takes `id`, so the section can point at it with
 * `aria-labelledby`. It is one colour: no gradient on a heading. Write titles in sentence case
 * with no full stop. Pass a `PillLink` or `PillButton` as the action: it is full width below
 * 480px by itself.
 *
 * The lead is at most 672px wide when centred and 584px otherwise; `leadClassName` changes that
 * (`max-w-[30.25rem]` for a short centred lead, for example).
 */
export function SectionHeader({
  id,
  tag,
  title,
  lead,
  align = "center",
  leadStrong = false,
  action,
  size = "section",
  className,
  leadClassName,
}: {
  id: string;
  tag?: string;
  title: string;
  lead?: string;
  align?: "center" | "split" | "left";
  /** Sets the lead heavier and brighter (500, 80% white, tighter lines), as the template does where the lead carries the message. */
  leadStrong?: boolean;
  action?: ReactNode;
  /** "panel" is the smaller heading used inside a card. */
  size?: "section" | "panel";
  className?: string;
  leadClassName?: string;
}) {
  const center = align === "center";
  const leadClasses = cn(
    "text-lead",
    center ? "max-w-[42rem]" : "max-w-[36.5rem]",
    leadStrong ? "leading-[1.45] font-medium text-fg-80" : "text-fg-60",
    // Below 810px (the template's phone layout) a lead that stays left-aligned is a little larger, heavier and brighter than a centred one: 17px, medium, 80% white (16px on the narrowest phones).
    // Not for "split": the gallery's split header is centred on a phone and keeps the small lead, and the numbers header passes these values itself.
    align === "left" &&
      "max-[50.5625rem]:leading-[1.45] max-[50.5625rem]:font-medium max-[50.5625rem]:text-fg-80 max-[50.5625rem]:min-[22.5rem]:text-[1.0625rem]",
    leadClassName,
  );

  return (
    <div
      className={cn(
        "flex min-w-0 flex-col",
        center ? "items-center text-center" : "items-start",
        className,
      )}
    >
      {tag ? <TagPill className="mb-6">{tag}</TagPill> : null}
      <BlurText
        as="h2"
        id={id}
        text={title}
        className={cn(
          "max-w-full text-fg lg:max-w-[55.5rem]",
          size === "panel" ? "text-panel" : "text-section",
        )}
      />
      {lead || action ? (
        // Split: the lead always starts 24px under the heading and the action's foot is level with the lead's. A lead shorter than the button stays at the top of the row.
        <div
          className={cn(
            "mt-6 flex w-full min-w-0 flex-col gap-8",
            center && "items-center min-[50.625rem]:gap-10",
            align === "split" &&
              "min-[50.625rem]:flex-row min-[50.625rem]:items-start min-[50.625rem]:justify-between",
          )}
        >
          {lead ? (
            lead.trim().split(/\s+/).length <= BLUR_LEAD_MAX_WORDS ? (
              <BlurText
                as="p"
                text={lead}
                delay={0.1}
                className={leadClasses}
              />
            ) : (
              <p className={leadClasses}>{lead}</p>
            )
          ) : null}
          {action ? (
            <Reveal
              y={30}
              className={cn(
                "flex w-full shrink-0 xs:w-auto",
                center && "justify-center",
                align === "split" && "min-[50.625rem]:self-end",
              )}
            >
              {action}
            </Reveal>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
