import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

const GLOW = {
  none: "",
  foot: "glow-foot",
  strong: "glow-strong",
  dual: "glow-dual",
} as const;

const TONE = {
  raised: "",
  // The page colour shows through: an outline only.
  flush: "bg-transparent",
  sunken: "bg-noir-sunken",
} as const;

/**
 * The dark card: a slightly raised fill, a hairline, and optionally a warm glow rising from the
 * foot. No shadow and no lift. It does not clip its contents, so sticky children keep working.
 * Set `--glow-o` (0 to 1) in a class or style to dim the glow at rest and raise it on hover.
 * Other attributes (id, aria-*, data-*) pass through to the element.
 */
export function GlowCard({
  as: Component = "div",
  glow = "none",
  tone = "raised",
  className,
  children,
  ...props
}: {
  as?: "div" | "article" | "li" | "section";
  glow?: keyof typeof GLOW;
  tone?: keyof typeof TONE;
  className?: string;
  children: ReactNode;
} & Omit<HTMLAttributes<HTMLElement>, "className" | "children">) {
  return (
    <Component className={cn("card-noir", GLOW[glow], TONE[tone], className)} {...props}>
      {children}
    </Component>
  );
}

const LOZENGE = { 4: "size-1", 6: "size-1.5", 8: "size-2" } as const;

/** A small gold diamond, for separators between items in a row and for bullets. Badge marks are a round dot (`GoldDot`). */
export function Lozenge({ size = 6, className }: { size?: 4 | 6 | 8; className?: string }) {
  return <span aria-hidden="true" className={cn("inline-block shrink-0 rotate-45 bg-gold-bright", LOZENGE[size], className)} />;
}

/** A small round gold dot: 6px before a badge's text (the hero badge, product badges), 4px under the current page in the navigation. */
export function GoldDot({ size = 6, className }: { size?: 4 | 6; className?: string }) {
  return <span aria-hidden="true" className={cn("inline-block shrink-0 rounded-full bg-gold-bright", size === 4 ? "size-1" : "size-1.5", className)} />;
}
