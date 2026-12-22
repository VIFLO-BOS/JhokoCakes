"use client";

import { Minus, Plus } from "lucide-react";
import { useState, type KeyboardEvent } from "react";
import { clamp, cn } from "@/lib/utils";

export interface QuantityStepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** "sm" (36px) is for dense dashboard rows only. */
  size?: "sm" | "md";
  disabled?: boolean;
  /** Names the control for assistive technology, e.g. "Quantity of Red velvet cake". */
  label?: string;
  id?: string;
  className?: string;
}

/** The nearest allowed value: on the step grid that starts at `min`, and never outside `min`…`max`. */
function nearestAllowed(raw: number, min: number, max: number | undefined, step: number): number {
  const snapped = min + Math.round((raw - min) / step) * step;
  const highest = max === undefined ? Number.MAX_SAFE_INTEGER : min + Math.floor((max - min) / step) * step;
  return clamp(snapped, min, Math.max(min, highest));
}

function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max,
  step = 1,
  size = "md",
  disabled = false,
  label = "Quantity",
  id,
  className,
}: QuantityStepperProps) {
  /** What is being typed, until it is committed on blur or Enter. */
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? String(value);

  const commit = (raw: number) => {
    const next = nearestAllowed(raw, min, max, step);
    if (next !== value) onChange(next);
  };

  const commitDraft = () => {
    if (draft === null) return;
    const typed = Number.parseInt(draft, 10);
    setDraft(null);
    if (!Number.isNaN(typed)) commit(typed);
  };

  const stepBy = (direction: 1 | -1) => {
    setDraft(null);
    commit(value + direction * step);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      commitDraft();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      stepBy(1);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      stepBy(-1);
    }
  };

  const buttonClasses = cn(
    "inline-flex shrink-0 items-center justify-center rounded-full text-espresso transition-colors duration-150 ease-brand",
    "not-disabled:hover:bg-ivory-deep disabled:opacity-50",
    size === "sm" ? "size-9" : "size-11",
  );

  return (
    // Noir: the sunken fill of the other form controls, with the border drawn over the panel behind (see controlClasses).
    <div
      className={cn(
        "inline-flex max-w-full items-center rounded-full border border-line-strong bg-[color:var(--field-fill,var(--color-white))]",
        "[html:has([data-theme=noir])_&]:bg-clip-padding [html:has([data-theme=noir])_&]:[--field-fill:var(--color-noir-sunken)]",
        className,
      )}
    >
      <button type="button" aria-label={`Decrease ${lowerFirst(label)}`} disabled={disabled || value - step < min} onClick={() => stepBy(-1)} className={buttonClasses}>
        <Minus aria-hidden="true" className="size-4" />
      </button>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        role="spinbutton"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={min}
        aria-valuemax={max}
        disabled={disabled}
        value={shown}
        style={{ width: `calc(${Math.max(2, shown.length)}ch + 0.75rem)` }}
        className={cn(
          "min-w-0 bg-transparent text-center font-semibold text-espresso tabular-nums disabled:cursor-not-allowed disabled:opacity-50",
          size === "sm" ? "h-9" : "h-11",
        )}
        onChange={(event) => setDraft(event.target.value.replace(/\D/g, "").slice(0, 6))}
        onFocus={(event) => event.target.select()}
        onBlur={commitDraft}
        onKeyDown={onKeyDown}
      />
      <button
        type="button"
        aria-label={`Increase ${lowerFirst(label)}`}
        disabled={disabled || (max !== undefined && value + step > max)}
        onClick={() => stepBy(1)}
        className={buttonClasses}
      >
        <Plus aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}
