import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SpinnerProps {
  className?: string;
  /** Announced to screen readers. Defaults to "Loading". */
  label?: string;
}

/** The one looping animation in the system: it only runs while something is in progress. */
export function Spinner({ className, label = "Loading" }: SpinnerProps) {
  return (
    <span role="status" className="inline-flex shrink-0 items-center justify-center">
      <LoaderCircle aria-hidden="true" className={cn("size-5 animate-spin", className)} />
      <span className="sr-only">{label}</span>
    </span>
  );
}
