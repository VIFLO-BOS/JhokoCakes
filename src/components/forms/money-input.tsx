"use client";

import { useState, type ReactNode, type Ref } from "react";
import type { FieldPath, FieldValues, UseFormReturn } from "react-hook-form";
import { ControlledField } from "@/components/forms/field";
import { Input } from "@/components/ui/input";
import { NAIRA, koboToNairaInput, parseNaira } from "@/lib/money";
import { cn } from "@/lib/utils";

/** 2500050 → "25,000.50" */
function display(kobo: number | null): string {
  if (kobo === null) return "";
  const [whole = "0", fraction] = koboToNairaInput(kobo).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return fraction === undefined ? grouped : `${grouped}.${fraction}`;
}

/** What the typed text is worth in kobo. A trailing "." (mid-way through typing "12.50") is ignored. */
function parse(text: string): number | null {
  const trimmed = text.trim().replace(/\.$/, "");
  return trimmed === "" ? null : parseNaira(trimmed);
}

export interface MoneyInputProps {
  /** The amount in kobo; `null` when the input is empty or does not hold a valid amount. */
  value: number | null;
  onChange: (kobo: number | null) => void;
  id: string;
  name?: string;
  placeholder?: string;
  disabled?: boolean;
  ariaInvalid?: boolean;
  ariaDescribedBy?: string;
  onBlur?: () => void;
  ref?: Ref<HTMLInputElement>;
  className?: string;
}

/** A naira amount typed as text ("25000", "25,000.50") and reported in kobo. Thousands separators are added on blur. */
export function MoneyInput({ value, onChange, id, name, placeholder, disabled, ariaInvalid, ariaDescribedBy, onBlur, ref, className }: MoneyInputProps) {
  const [text, setText] = useState(() => display(value));
  const [syncedValue, setSyncedValue] = useState(value);

  // The value changed from outside (a form reset, a loaded record): show it, unless the text already means it.
  if (value !== syncedValue) {
    setSyncedValue(value);
    if (parse(text) !== value) setText(display(value));
  }

  return (
    <div className={cn("relative w-full min-w-0", className)}>
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center font-medium text-cocoa">
        {NAIRA}
      </span>
      <Input
        ref={ref}
        id={id}
        name={name}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        placeholder={placeholder}
        disabled={disabled}
        aria-invalid={ariaInvalid || undefined}
        aria-describedby={ariaDescribedBy}
        value={text}
        className="pl-9 tabular-nums"
        onChange={(event) => {
          const next = event.target.value.replace(/[^\d.,\s]/g, "");
          setText(next);
          const kobo = parse(next);
          if (kobo !== value) onChange(kobo);
        }}
        onBlur={() => {
          const kobo = parse(text);
          if (kobo !== null) setText(display(kobo));
          onBlur?.();
        }}
      />
    </div>
  );
}

export interface MoneyFieldProps<TValues extends FieldValues, TContext = unknown, TOutput = TValues> {
  form: UseFormReturn<TValues, TContext, TOutput>;
  /** Dot path of a kobo amount in the form's values. */
  name: FieldPath<TValues>;
  label: ReactNode;
  hint?: ReactNode;
  required?: boolean;
  optional?: boolean;
  placeholder?: string;
  disabled?: boolean;
  /** What an empty input stores: `null` (the default, for `.nullable()` amounts) or `undefined` (for `.optional()` ones). */
  emptyAs?: "null" | "undefined";
  className?: string;
}

/** A labelled `MoneyInput` bound to a React Hook Form value held in kobo. */
export function MoneyField<TValues extends FieldValues, TContext = unknown, TOutput = TValues>({
  form,
  name,
  label,
  hint,
  required,
  optional,
  placeholder,
  disabled,
  emptyAs = "null",
  className,
}: MoneyFieldProps<TValues, TContext, TOutput>) {
  return (
    <ControlledField form={form} name={name} label={label} hint={hint} required={required} optional={optional} className={className}>
      {({ field, id, aria }) => (
        <MoneyInput
          ref={field.ref}
          id={id}
          name={field.name}
          value={typeof field.value === "number" ? field.value : null}
          onChange={(kobo) => field.onChange(kobo === null && emptyAs === "undefined" ? undefined : kobo)}
          onBlur={field.onBlur}
          placeholder={placeholder}
          disabled={disabled}
          ariaInvalid={aria["aria-invalid"]}
          ariaDescribedBy={aria["aria-describedby"]}
        />
      )}
    </ControlledField>
  );
}
