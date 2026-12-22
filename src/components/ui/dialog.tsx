"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ComponentProps, HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

// On a noir page "deep" is a pale colour, so the scrim there is the page's own black at 70%.
export const overlayClasses =
  "fixed inset-0 z-50 bg-deep/50 duration-200 ease-brand data-[state=closed]:animate-out data-[state=closed]:fade-out data-[state=open]:animate-in data-[state=open]:fade-in [html:has([data-theme=noir])_&]:bg-noir/70";

export const closeButtonClasses =
  "absolute top-2 right-2 inline-flex size-11 items-center justify-center rounded-full text-cocoa transition-colors duration-150 ease-brand hover:bg-ivory-deep hover:text-espresso";

export interface DialogContentProps extends ComponentProps<typeof DialogPrimitive.Content> {
  /** Classes for the scrolling area that holds the children (padding lives here). */
  bodyClassName?: string;
}

/**
 * Centred panel from 480px up; a bottom sheet below that, where a centred box would leave no room.
 * The body scrolls inside the panel and the close button stays put.
 */
export function DialogContent({ className, bodyClassName, children, ...props }: DialogContentProps) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className={overlayClasses} />
      <DialogPrimitive.Content
        className={cn(
          "fixed inset-x-0 bottom-0 z-50 flex max-h-[calc(100dvh-2rem)] w-full flex-col overflow-hidden rounded-t-panel bg-white text-espresso shadow-overlay",
          "xs:inset-x-auto xs:top-1/2 xs:bottom-auto xs:left-1/2 xs:w-[calc(100%-2rem)] xs:max-w-lg xs:-translate-x-1/2 xs:-translate-y-1/2 xs:rounded-panel",
          "duration-200 ease-brand data-[state=closed]:animate-out data-[state=closed]:fade-out data-[state=open]:animate-in data-[state=open]:fade-in",
          "data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom",
          "xs:data-[state=closed]:slide-out-to-bottom-2 xs:data-[state=closed]:zoom-out-95 xs:data-[state=open]:slide-in-from-bottom-2 xs:data-[state=open]:zoom-in-95",
          className,
        )}
        {...props}
      >
        <div
          className={cn(
            "min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]",
            "2xs:px-5 2xs:pt-5 2xs:pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-6 sm:pb-6",
            bodyClassName,
          )}
        >
          {children}
        </div>
        <DialogPrimitive.Close aria-label="Close" className={closeButtonClasses}>
          <X aria-hidden="true" className="size-5" />
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

/** Leaves room on the right for the close button. */
export function DialogHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex min-w-0 flex-col gap-2 pr-10", className)} {...props} />;
}

/** Actions stack full-width (primary on top) below 480px and sit side by side, right-aligned, above it. */
export function DialogFooter({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mt-6 flex flex-col-reverse gap-2 xs:flex-row xs:justify-end", className)} {...props} />;
}

export type DialogTitleProps = ComponentProps<typeof DialogPrimitive.Title>;

export function DialogTitle({ className, ...props }: DialogTitleProps) {
  // text-h3 stays outside cn(): tailwind-merge reads it as a text colour and would drop it when className sets one.
  return <DialogPrimitive.Title className={`text-h3 ${cn("break-anywhere", className)}`} {...props} />;
}

export type DialogDescriptionProps = ComponentProps<typeof DialogPrimitive.Description>;

export function DialogDescription({ className, ...props }: DialogDescriptionProps) {
  return <DialogPrimitive.Description className={cn("text-sm text-cocoa", className)} {...props} />;
}
