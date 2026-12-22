"use client";

import { X } from "lucide-react";
import { useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";

export interface TagInputProps {
  value: string[];
  onChange: (tags: string[]) => void;
  id: string;
  placeholder?: string;
  /** The most tags allowed. */
  max?: number;
  disabled?: boolean;
  ariaInvalid?: boolean;
  ariaDescribedBy?: string;
  onBlur?: () => void;
  className?: string;
}

/** Type a tag and press Enter or comma to add it; Backspace in the empty input removes the last one. */
export function TagInput({ value, onChange, id, placeholder, max, disabled = false, ariaInvalid, ariaDescribedBy, onBlur, className }: TagInputProps) {
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const full = max !== undefined && value.length >= max;

  /** Adds every new tag found in `raw` (several when it holds commas or line breaks), skipping repeats. */
  const add = (raw: string) => {
    const taken = new Set(value.map((tag) => tag.toLowerCase()));
    const added: string[] = [];
    for (const part of raw.split(/[,\n]/)) {
      const tag = part.trim().replace(/\s+/g, " ");
      if (!tag || taken.has(tag.toLowerCase())) continue;
      if (max !== undefined && value.length + added.length >= max) break;
      taken.add(tag.toLowerCase());
      added.push(tag);
    }
    if (added.length > 0) onChange([...value, ...added]);
    setDraft("");
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      add(draft);
    } else if (event.key === "Backspace" && draft === "" && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  };

  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData("text");
    if (!/[,\n]/.test(pasted)) return;
    event.preventDefault();
    add(`${draft}${pasted}`);
  };

  return (
    <div
      data-invalid={ariaInvalid || undefined}
      onClick={() => inputRef.current?.focus()}
      className={cn(
        "flex min-h-[var(--field-h,2.75rem)] w-full min-w-0 cursor-text flex-wrap items-center gap-1.5 rounded-control border border-line-strong bg-[color:var(--field-fill,var(--color-white))] p-1.5",
        "transition-colors duration-150 ease-brand focus-within:border-espresso data-[invalid]:border-danger",
        // Noir: the same sunken fill and 48px as the other controls (see controlClasses).
        "[html:has([data-theme=noir])_&]:bg-clip-padding [html:has([data-theme=noir])_&]:[--field-fill:var(--color-noir-sunken)] [html:has([data-theme=noir])_&]:[--field-h:3rem]",
        "has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-champagne-ink",
        disabled && "cursor-not-allowed opacity-50",
        className,
      )}
    >
      {value.map((tag) => (
        <span key={tag} className="inline-flex min-h-8 max-w-full min-w-0 items-center gap-0.5 rounded-full bg-blush py-0.5 pr-0.5 pl-3 text-sm text-espresso">
          <span className="min-w-0 break-anywhere">{tag}</span>
          <button
            type="button"
            aria-label={`Remove ${tag}`}
            disabled={disabled}
            onClick={(event) => {
              event.stopPropagation();
              onChange(value.filter((other) => other !== tag));
            }}
            className="relative inline-flex size-7 shrink-0 items-center justify-center rounded-full text-cocoa transition-colors duration-150 ease-brand after:absolute after:inset-x-0 after:-inset-y-2 not-disabled:hover:bg-blush-soft not-disabled:hover:text-espresso"
          >
            <X aria-hidden="true" className="size-3.5" />
          </button>
        </span>
      ))}
      <input
        ref={inputRef}
        id={id}
        type="text"
        autoComplete="off"
        enterKeyHint="done"
        value={draft}
        readOnly={full}
        disabled={disabled}
        aria-invalid={ariaInvalid || undefined}
        aria-describedby={ariaDescribedBy}
        placeholder={full ? `Limit of ${max} reached` : value.length === 0 ? placeholder : undefined}
        className="h-8 min-w-24 flex-1 bg-transparent px-1.5 text-espresso outline-hidden placeholder:text-muted disabled:cursor-not-allowed"
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
        onBlur={() => {
          if (draft.trim()) add(draft);
          onBlur?.();
        }}
      />
    </div>
  );
}
