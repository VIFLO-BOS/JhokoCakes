"use client";

import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import type { CSSProperties } from "react";
import { Toaster as SonnerToaster, type ToasterProps } from "sonner";
import { Spinner } from "@/components/ui/spinner";

export { toast } from "sonner";

/** Sonner reads its colours and radius from these custom properties. */
const brand = {
  "--normal-bg": "var(--color-white)",
  "--normal-text": "var(--color-espresso)",
  "--normal-border": "var(--color-line)",
  "--border-radius": "var(--radius-panel)",
} as CSSProperties;

/**
 * Mounted once in the root layout. Bottom-right on wide screens; sonner pins toasts to the full
 * width (inside `mobileOffset`) on narrow ones, so they fit a 250px screen.
 */
export function Toaster(props: ToasterProps) {
  return (
    <SonnerToaster
      position="bottom-right"
      mobileOffset={12}
      gap={10}
      style={brand}
      icons={{
        success: <CircleCheck aria-hidden="true" className="size-5 text-success" />,
        error: <CircleAlert aria-hidden="true" className="size-5 text-danger" />,
        warning: <TriangleAlert aria-hidden="true" className="size-5 text-warning" />,
        info: <Info aria-hidden="true" className="size-5 text-info" />,
        loading: <Spinner className="size-5 text-cocoa" />,
      }}
      toastOptions={{
        classNames: {
          toast: "font-sans! shadow-overlay! items-start!",
          title: "text-sm! font-semibold! break-anywhere",
          description: "text-sm! text-cocoa! break-anywhere",
          actionButton: "rounded-full! bg-deep! text-ivory! font-semibold!",
          cancelButton: "rounded-full! bg-ivory-deep! text-espresso! font-semibold!",
        },
      }}
      {...props}
    />
  );
}
