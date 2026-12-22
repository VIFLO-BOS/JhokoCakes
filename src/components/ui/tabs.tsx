"use client";

import * as TabsPrimitive from "@radix-ui/react-tabs";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export type TabsProps = ComponentProps<typeof TabsPrimitive.Root>;

export function Tabs({ className, ...props }: TabsProps) {
  return <TabsPrimitive.Root className={cn("min-w-0", className)} {...props} />;
}

export type TabsListProps = ComponentProps<typeof TabsPrimitive.List>;

/** A pill group that scrolls sideways inside itself when the tabs do not fit. */
export function TabsList({ className, ...props }: TabsListProps) {
  return (
    <TabsPrimitive.List className={cn("scroll-x w-fit max-w-full gap-1 rounded-full border border-line bg-white p-1", className)} {...props} />
  );
}

export type TabsTriggerProps = ComponentProps<typeof TabsPrimitive.Trigger>;

/** 36px tall to keep the group light; the tappable area reaches 44px through the list's padding. */
export function TabsTrigger({ className, ...props }: TabsTriggerProps) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        "relative inline-flex min-h-9 shrink-0 snap-start items-center justify-center gap-2 rounded-full px-4 text-sm font-medium whitespace-nowrap text-cocoa",
        "transition-colors duration-200 ease-brand after:absolute after:inset-x-0 after:-inset-y-1",
        "hover:text-espresso disabled:opacity-50 data-[state=active]:bg-deep data-[state=active]:text-ivory",
        // Noir: the chosen tab is a dark tile with a gold hairline, not a pale pill.
        "[html:has([data-theme=noir])_&]:data-[state=active]:bg-noir-tile [html:has([data-theme=noir])_&]:data-[state=active]:text-fg [html:has([data-theme=noir])_&]:data-[state=active]:shadow-[inset_0_0_0_1px_var(--color-hair-gold)]",
        className,
      )}
      {...props}
    />
  );
}

export type TabsContentProps = ComponentProps<typeof TabsPrimitive.Content>;

export function TabsContent({ className, ...props }: TabsContentProps) {
  return <TabsPrimitive.Content className={cn("mt-4 min-w-0", className)} {...props} />;
}
