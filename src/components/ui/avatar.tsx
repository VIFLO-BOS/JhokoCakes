"use client";

import * as AvatarPrimitive from "@radix-ui/react-avatar";
import { cn, initials } from "@/lib/utils";

const sizes = {
  sm: "size-8 text-xs [html:has([data-theme=noir])_&]:text-sm",
  md: "size-10 text-sm",
  lg: "size-14 text-lg",
} as const;

export interface AvatarProps {
  /** The person's name: announced to screen readers and the source of the initials. */
  name: string;
  src?: string | null;
  size?: keyof typeof sizes;
  className?: string;
}

/** The photo when there is one that loads; otherwise the person's initials on blush. */
export function Avatar({ name, src, size = "md", className }: AvatarProps) {
  return (
    <AvatarPrimitive.Root
      role="img"
      aria-label={name}
      className={cn("inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-blush font-semibold text-espresso select-none", sizes[size], className)}
    >
      {src ? <AvatarPrimitive.Image src={src} alt="" className="size-full object-cover" /> : null}
      <AvatarPrimitive.Fallback aria-hidden="true">{initials(name) || "?"}</AvatarPrimitive.Fallback>
    </AvatarPrimitive.Root>
  );
}
