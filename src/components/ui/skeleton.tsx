import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** A still placeholder block (the motion rules allow no looping shimmer). Size it with `className`. */
export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden="true" className={cn("max-w-full rounded-control bg-ivory-deep", className)} {...props} />;
}
