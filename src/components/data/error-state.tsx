"use client";

import { RotateCw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface ErrorStateProps {
  title?: string;
  description?: string;
  /** Called by the "Try again" button: pass the `reset` function an `error.tsx` boundary receives. */
  retry?: () => void;
  className?: string;
}

export function ErrorState({
  title = "Something went wrong",
  description = "We could not load this right now. Please try again in a moment.",
  retry,
  className,
}: ErrorStateProps) {
  return (
    <div role="alert" className={cn("flex min-w-0 flex-col items-center rounded-panel border border-line bg-white px-4 py-10 text-center", className)}>
      <div aria-hidden="true" className="mb-4 flex size-12 items-center justify-center rounded-full bg-danger-soft text-danger">
        <TriangleAlert className="size-5" />
      </div>
      <p className="text-title max-w-full break-anywhere [html:has([data-theme=noir])_&]:text-item-title">{title}</p>
      <p className="mt-1.5 max-w-sm text-sm text-cocoa">{description}</p>
      {retry ? (
        <Button variant="secondary" className="mt-5" onClick={retry}>
          <RotateCw aria-hidden="true" />
          Try again
        </Button>
      ) : null}
    </div>
  );
}
