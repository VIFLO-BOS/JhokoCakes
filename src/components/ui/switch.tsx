"use client";

import * as SwitchPrimitive from "@radix-ui/react-switch";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export type SwitchProps = ComponentProps<typeof SwitchPrimitive.Root>;

/** A 44×24px track; the tappable area is extended to 44px tall. */
export function Switch({ className, ...props }: SwitchProps) {
  return (
    <SwitchPrimitive.Root
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full bg-muted transition-colors duration-200 ease-brand",
        "after:absolute after:inset-x-0 after:-inset-y-2.5 data-[state=checked]:bg-deep disabled:opacity-50",
        // Noir: off is a dark track with an outline and a pale thumb; on is the primary button's gold with a dark thumb.
        // --fill-primary is "none" on light pages, so the gradient class draws nothing there.
        "data-[state=checked]:bg-(image:--fill-primary)",
        "[html:has([data-theme=noir])_&]:bg-noir-tile [html:has([data-theme=noir])_&]:shadow-[inset_0_0_0_1px_var(--color-hair-35)] [html:has([data-theme=noir])_&]:data-[state=checked]:shadow-(--bevel-primary)",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          "block size-5 translate-x-0.5 rounded-full bg-white transition-transform duration-200 ease-brand data-[state=checked]:translate-x-[1.375rem]",
          "[html:has([data-theme=noir])_&]:bg-fg-60 [html:has([data-theme=noir])_&]:data-[state=checked]:bg-gold-ink",
        )}
      />
    </SwitchPrimitive.Root>
  );
}
