import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * The storefront's pill buttons.
 *
 * - `gold`: the one filled call to action. At most one per screenful. Its label is dark ink
 *   (white on gold cannot be read).
 * - `outline`: the partner of a gold button (gold hairline).
 * - `ghost`: quiet actions, chips, "see all" links.
 * - `paper`: the single pale pill (the cart in the navigation).
 *
 * On devices that hover, from 480px, the label rolls upward as a copy rises into its place, and
 * the arrow swaps. That is CSS only (see "Label roll" in globals.css); the copy is hidden from
 * assistive technology and is not rendered at all on phones, so long labels wrap freely there.
 */

export type PillVariant = "gold" | "outline" | "ghost" | "paper";

const VARIANT: Record<PillVariant, string> = {
  gold: "btn-gold",
  outline: "btn-outline",
  ghost: "btn-ghost",
  paper: "btn-paper",
};

interface PillOwnProps {
  /** The label. Plain text only: it is written twice for the roll. */
  children: string;
  variant?: PillVariant;
  /** Show the arrow. On by default for `gold`, off for the others. */
  arrow?: boolean;
  /** "below-xs" (default): full width below 480px, natural width above. */
  full?: "always" | "below-xs" | false;
  className?: string;
}

function pillClasses({ variant = "gold", arrow, full = "below-xs", className }: Omit<PillOwnProps, "children">): string {
  return cn(
    "btn",
    VARIANT[variant],
    // 16px side padding below 320px; from there 32px, with 24px on the arrow's side.
    "px-4 py-2.5",
    arrow ? "2xs:pr-6 2xs:pl-8" : "2xs:px-8",
    full === "always" && "w-full",
    full === "below-xs" && "w-full xs:w-auto",
    className,
  );
}

function PillContent({ label, arrow }: { label: string; arrow: boolean }) {
  return (
    <>
      <span className="label-roll">
        <span>{label}</span>
        <span aria-hidden="true">{label}</span>
      </span>
      {arrow ? <ArrowSwap /> : null}
    </>
  );
}

/**
 * The arrow, drawn to fill its box: 11 of the 24 units, so about 12.5px at 24px, the size of the
 * template's arrow. (An icon-set arrow is drawn 10 units wide and is shown smaller, which left
 * ours at two thirds of the size.)
 */
function Arrow() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" focusable="false">
      <path d="M6.5 17.5 17.5 6.5M8 6.5h9.5V16" />
    </svg>
  );
}

/** Two copies of the arrow; CSS slides one out to the top right as the other comes in from the bottom left. */
function ArrowSwap() {
  return (
    <span className="arrow-swap" aria-hidden="true">
      <Arrow />
      <Arrow />
    </span>
  );
}

export type PillLinkProps = PillOwnProps & Omit<ComponentProps<typeof Link>, "children" | "className">;

/** A pill that navigates. */
export function PillLink({ children, variant = "gold", arrow = variant === "gold", full, className, ...props }: PillLinkProps) {
  return (
    <Link className={pillClasses({ variant, arrow, full, className })} {...props}>
      <PillContent label={children} arrow={arrow} />
    </Link>
  );
}

export type PillButtonProps = PillOwnProps & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "className">;

/** A pill that performs an action. `type` defaults to "button" so it never submits a form by accident. */
export function PillButton({ children, variant = "gold", arrow = variant === "gold", full, className, type = "button", ...props }: PillButtonProps) {
  return (
    <button type={type} className={pillClasses({ variant, arrow, full, className })} {...props}>
      <PillContent label={children} arrow={arrow} />
    </button>
  );
}

/**
 * The round arrow badge used on cards. Decorative: the card's link or button carries the name.
 *
 * - `gold`: filled.
 * - `outline` (default): gold hairline; fills gold when pointed at or focused.
 * - `neutral`: grey hairline, never gold (sold out).
 *
 * It answers to the link or button around it. On a card whose link does not wrap the disc, put
 * `data-arrow-host` on the card element and the disc answers to the whole card.
 */
export function ArrowDisc({ tone = "outline", size = 44, className }: { tone?: "gold" | "outline" | "neutral"; size?: 44 | 24; className?: string }) {
  return (
    <span className={cn("arrow-disc", className)} data-tone={tone} data-size={size} aria-hidden="true">
      <ArrowSwap />
    </span>
  );
}
