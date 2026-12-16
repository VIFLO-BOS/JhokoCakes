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
 * Mounted once in the root layout. Top centre at every width: the bottom of the screen holds the
 * primary actions (the editors' sticky save bars, the product page's add-to-cart bar, dialogs that
 * open as bottom sheets on phones), and a toast there would cover them and pause while the pointer
 * rests on it. The top offset clears the storefront's floating navigation and the dashboard's
 * phone top bar (both end 56px down), so the cart and menu buttons stay usable. Sonner pins toasts
 * to the full width (inside `mobileOffset`) on narrow screens, so they fit a 250px screen.
 */
export function Toaster(props: ToasterProps) {
  return (
    <SonnerToaster
      position="top-center"
      offset={{ top: 64 }}
      mobileOffset={{ top: 64, right: 12, bottom: 12, left: 12 }}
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
