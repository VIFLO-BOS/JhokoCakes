"use client";

import * as SheetPrimitive from "@radix-ui/react-dialog";
import { cva, type VariantProps } from "class-variance-authority";
import { X } from "lucide-react";
import type { ComponentProps, HTMLAttributes } from "react";
import { closeButtonClasses, overlayClasses } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export const Sheet = SheetPrimitive.Root;
export const SheetTrigger = SheetPrimitive.Trigger;
export const SheetClose = SheetPrimitive.Close;

const sheetVariants = cva(
  "fixed z-50 flex flex-col overflow-hidden bg-white text-espresso shadow-overlay duration-250 ease-brand data-[state=closed]:animate-out data-[state=open]:animate-in",
  {
    variants: {
      side: {
        right: "inset-y-0 right-0 h-dvh w-full data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right xs:max-w-[26.25rem]",
        left: "inset-y-0 left-0 h-dvh w-full data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left xs:max-w-[26.25rem]",
        bottom: "inset-x-0 bottom-0 max-h-[90dvh] w-full rounded-t-panel data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom",
      },
    },
    defaultVariants: { side: "right" },
  },
);

export type SheetSide = NonNullable<VariantProps<typeof sheetVariants>["side"]>;

export interface SheetContentProps extends ComponentProps<typeof SheetPrimitive.Content> {
  side?: SheetSide;
}

/**
 * A column: put `SheetHeader`, then `SheetBody` (the part that scrolls), then `SheetFooter` inside,
 * so the header and the actions stay visible while the content scrolls.
 */
export function SheetContent({ side = "right", className, children, ...props }: SheetContentProps) {
  return (
    <SheetPrimitive.Portal>
      <SheetPrimitive.Overlay className={overlayClasses} />
      <SheetPrimitive.Content className={cn(sheetVariants({ side }), className)} {...props}>
        {children}
        <SheetPrimitive.Close aria-label="Close" className={closeButtonClasses}>
          <X aria-hidden="true" className="size-5" />
        </SheetPrimitive.Close>
      </SheetPrimitive.Content>
    </SheetPrimitive.Portal>
  );
}

/** Leaves room on the right for the close button. */
export function SheetHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex min-w-0 shrink-0 flex-col gap-1.5 border-b border-line py-4 pr-14 pl-4 sm:pl-6", className)} {...props} />;
}

export function SheetBody({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:px-6", className)} {...props} />;
}

export function SheetFooter({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("flex shrink-0 flex-col gap-2 border-t border-line px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6", className)}
      {...props}
    />
  );
}

export type SheetTitleProps = ComponentProps<typeof SheetPrimitive.Title>;

export function SheetTitle({ className, ...props }: SheetTitleProps) {
  return <SheetPrimitive.Title className={`text-h3 ${cn("break-anywhere", className)}`} {...props} />;
}

export type SheetDescriptionProps = ComponentProps<typeof SheetPrimitive.Description>;

export function SheetDescription({ className, ...props }: SheetDescriptionProps) {
  return <SheetPrimitive.Description className={cn("text-sm text-cocoa", className)} {...props} />;
}
