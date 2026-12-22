"use client";

import * as RadioGroupPrimitive from "@radix-ui/react-radio-group";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export type RadioGroupProps = ComponentProps<typeof RadioGroupPrimitive.Root>;

export function RadioGroup({ className, ...props }: RadioGroupProps) {
  return <RadioGroupPrimitive.Root className={cn("grid min-w-0 gap-3", className)} {...props} />;
}

export type RadioGroupItemProps = ComponentProps<typeof RadioGroupPrimitive.Item>;

/** A 20px circle whose tappable area is extended to 44px. Pair each item with a `Label` pointing at its `id`. */
export function RadioGroupItem({ className, ...props }: RadioGroupItemProps) {
  return (
    <RadioGroupPrimitive.Item
      className={cn(
        "relative inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-muted bg-white",
        "transition-colors duration-150 ease-brand after:absolute after:-inset-3",
        "data-[state=checked]:border-deep disabled:opacity-50 aria-invalid:border-danger",
        // Noir: a sunken well; chosen, the ring and the dot are gold.
        "[html:has([data-theme=noir])_&]:bg-noir-sunken [html:has([data-theme=noir])_&]:data-[state=checked]:border-gold-bright",
        className,
      )}
      {...props}
    >
      <RadioGroupPrimitive.Indicator className="block size-2.5 rounded-full bg-deep [html:has([data-theme=noir])_&]:bg-gold-bright" />
    </RadioGroupPrimitive.Item>
  );
}
