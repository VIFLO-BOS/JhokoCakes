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
        "relative flex min-h-11 min-w-0 gap-3 rounded-control border p-3.5 transition-colors duration-200",
        // Chosen: a gold hairline and a lighter fill, with the radio's filled dot (never colour alone).
        checked ? "border-hair-gold-strong bg-noir-tile" : "border-hair-16 bg-noir-sunken",
        disabled ? "cursor-not-allowed" : "cursor-pointer",
        !disabled && !checked && "hover:border-hair-35",
        className,
      )}
    >
      <RadioGroupItem id={id} value={value} disabled={disabled} aria-describedby={reason ? `${id}-reason` : undefined} className="mt-0.5" />
      <span className={cn("min-w-0 flex-1", disabled && "opacity-60")}>
        {children}
        {reason ? (
          <span id={`${id}-reason`} className="mt-1 block text-sm text-fg-60">
            {reason}
          </span>
        ) : null}
      </span>
    </label>
  );
}
