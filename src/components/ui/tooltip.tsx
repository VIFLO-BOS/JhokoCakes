"use client";

import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export type TooltipProviderProps = ComponentProps<typeof TooltipPrimitive.Provider>;

export function TooltipProvider({ delayDuration = 200, ...props }: TooltipProviderProps) {
  return <TooltipPrimitive.Provider delayDuration={delayDuration} {...props} />;
}

export const Tooltip = TooltipPrimitive.Root;
export const TooltipTrigger = TooltipPrimitive.Trigger;

export type TooltipContentProps = ComponentProps<typeof TooltipPrimitive.Content>;

/** Supplementary text only: a tooltip never shows on touch, so nothing essential belongs in one. */
export function TooltipContent({ className, sideOffset = 6, ...props }: TooltipContentProps) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        sideOffset={sideOffset}
        collisionPadding={12}
        className={cn(
          "z-50 max-w-[min(15rem,calc(100vw-1.5rem))] rounded-control bg-deep px-3 py-2 text-xs leading-snug text-ivory shadow-overlay",
          "animate-in duration-150 ease-brand fade-in data-[state=closed]:animate-out data-[state=closed]:fade-out",
          // Noir: a dark tile with pale 14px text (the overlay shadow adds its hairline), not a pale box.
          "[html:has([data-theme=noir])_&]:bg-noir-tile [html:has([data-theme=noir])_&]:text-sm [html:has([data-theme=noir])_&]:text-fg",
          className,
        )}
        {...props}
      />
    </TooltipPrimitive.Portal>
  );
}
