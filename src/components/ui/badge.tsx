import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export const badgeVariants = cva(
  "inline-flex max-w-full min-w-0 items-center gap-1 rounded-full align-middle font-medium whitespace-nowrap [&_svg]:size-3.5 [&_svg]:shrink-0",
  {
    variants: {
      tone: {
        neutral: "bg-ivory-deep text-cocoa",
        // Noir: the same dark tile as neutral, told apart by a soft gold hairline.
        blush: "bg-blush text-espresso [html:has([data-theme=noir])_&]:shadow-[inset_0_0_0_1px_var(--color-hair-gold-soft)]",
        // Noir: a 14% gold tint with pale gold words, like the status tones (flat gold with pale text is unreadable there).
        champagne: "bg-champagne text-deep [html:has([data-theme=noir])_&]:bg-gold-bright/14 [html:has([data-theme=noir])_&]:text-gold-light",
        success: "bg-success-soft text-success",
        warning: "bg-warning-soft text-warning",
        danger: "bg-danger-soft text-danger",
        info: "bg-info-soft text-info",
        // Noir: a sunken well with an outline, not a pale pill.
        dark: "bg-deep text-ivory [html:has([data-theme=noir])_&]:bg-noir-sunken [html:has([data-theme=noir])_&]:text-fg [html:has([data-theme=noir])_&]:shadow-[inset_0_0_0_1px_var(--color-hair-35)]",
      },
      // Noir: nothing is set under 14px.
      size: {
        sm: "px-2 py-0.5 text-xs [html:has([data-theme=noir])_&]:text-sm",
        md: "px-3 py-1 text-[0.8125rem] [html:has([data-theme=noir])_&]:text-sm",
      },
    },
    defaultVariants: { tone: "neutral", size: "md" },
  },
);

export type BadgeTone = NonNullable<VariantProps<typeof badgeVariants>["tone"]>;
export type BadgeSize = NonNullable<VariantProps<typeof badgeVariants>["size"]>;

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  size?: BadgeSize;
}

export function Badge({ className, tone, size, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone, size }), className)} {...props} />;
}
