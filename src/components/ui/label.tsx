"use client";

import * as LabelPrimitive from "@radix-ui/react-label";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export type LabelProps = ComponentProps<typeof LabelPrimitive.Root>;

/** Espresso on light pages; 80% white inside the noir scope. A `text-*` colour passed by the caller replaces both. */
export function Label({ className, ...props }: LabelProps) {
  return (
    <LabelPrimitive.Root
      className={cn("text-sm leading-snug font-medium text-[color:var(--label-ink,var(--color-espresso))] [html:has([data-theme=noir])_&]:[--label-ink:var(--color-fg-80)]", className)}
      {...props}
    />
  );
}
