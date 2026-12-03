"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { RadioGroupItem } from "@/components/ui/radio-group";

/**
 * One option of a radio group drawn as a card: the whole card is the label, so it is easy to tap.
 * Place inside a `RadioGroup`. A disabled card says why in `reason`.
 */
export function ChoiceCard({
  id,
  value,
  checked,
  disabled,
  reason,
  className,
  children,
}: {
  id: string;
  value: string;
  checked: boolean;
  disabled?: boolean;
  reason?: string | null;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label
      htmlFor={id}
      className={cn(
        "relative flex min-h-11 min-w-0 gap-3 rounded-control border p-3.5 transition-colors duration-150 ease-brand",
        checked ? "border-deep bg-blush-soft" : "border-line-strong bg-white",
        disabled ? "cursor-not-allowed bg-ivory-deep/60" : "cursor-pointer hover:border-muted",
        className,
      )}
    >
      <RadioGroupItem id={id} value={value} disabled={disabled} aria-describedby={reason ? `${id}-reason` : undefined} className="mt-0.5" />
      <span className={cn("min-w-0 flex-1", disabled && "opacity-70")}>
        {children}
        {reason ? (
          <span id={`${id}-reason`} className="mt-1 block text-sm text-muted">
            {reason}
          </span>
        ) : null}
      </span>
    </label>
  );
}
