"use client";

import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import { Check, Minus } from "lucide-react";
import { forwardRef, type ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils";

export type CheckboxProps = ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>;

/** A 20px box whose tappable area is extended to 44px by a transparent pseudo-element. */
export const Checkbox = forwardRef<HTMLButtonElement, CheckboxProps>(function Checkbox({ className, ...props }, ref) {
  return (
    <CheckboxPrimitive.Root
      ref={ref}
      className={cn(
        "group relative inline-flex size-5 shrink-0 items-center justify-center rounded-md border border-muted bg-white text-ivory",
        "transition-colors duration-150 ease-brand after:absolute after:-inset-3",
        "data-[state=checked]:border-deep data-[state=checked]:bg-deep data-[state=indeterminate]:border-deep data-[state=indeterminate]:bg-deep",
        "disabled:opacity-50 aria-invalid:border-danger",
        // Noir: a sunken box; ticked, it is the gold of the primary button with a dark tick (--fill-primary is "none" on light pages).
        "data-[state=checked]:bg-(image:--fill-primary) data-[state=indeterminate]:bg-(image:--fill-primary)",
        "[html:has([data-theme=noir])_&]:bg-noir-sunken [html:has([data-theme=noir])_&]:data-[state=checked]:border-gold-shade [html:has([data-theme=noir])_&]:data-[state=indeterminate]:border-gold-shade",
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator className="flex items-center justify-center">
        <Check aria-hidden="true" strokeWidth={3} className="size-3.5 group-data-[state=indeterminate]:hidden" />
        <Minus aria-hidden="true" strokeWidth={3} className="hidden size-3.5 group-data-[state=indeterminate]:block" />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
});
