"use client";

import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { formatMoney, percentOf } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { Selection, UploadedAsset } from "@/modules/cart/types";
import type { OptionChoice, OptionGroup } from "@/modules/catalog/types";
import { choiceBounds } from "@/modules/pricing/engine";
import { ImageUploader } from "@/components/media/image-uploader";
import { Input } from "@/components/ui/input";
import { optionGroupElementId } from "@/components/product/buy-context";

/**
 * One customisation option on the product page, drawn according to its kind:
 * radio cards, checkboxes with a limit, colour swatches, a short text, a number, or reference photos.
 */

/** Matches the pricing engine's defaults for groups that do not set their own limits. */
const DEFAULT_TEXT_LENGTH = 120;
const DEFAULT_IMAGE_MAX = 3;
const HARD_IMAGE_MAX = 5;

type Props = {
  group: OptionGroup;
  /** Price of the chosen size, for choices priced as a percentage of it. */
  variantPrice: number;
  selection: Selection | undefined;
  onChange: (value: Omit<Selection, "groupId">) => void;
  /** Validation message for this group, when there is one to show. */
  error?: string;
  disabled?: boolean;
};

function delta(choice: OptionChoice, variantPrice: number): number {
  return choice.priceMode === "percent" ? percentOf(variantPrice, choice.priceDelta) : choice.priceDelta;
}

function PriceDelta({ amount, className }: { amount: number; className?: string }) {
  if (amount <= 0) return null;
  return <span className={`price-figures ${cn("shrink-0 whitespace-nowrap text-sm text-cocoa", className)}`}>+{formatMoney(amount)}</span>;
}

/** "Choose one", "Choose up to 2", "Choose 2 to 4". */
function boundsHint(group: OptionGroup): string | null {
  if (group.kind !== "multi" && group.kind !== "colour") return null;
  const { min, max } = choiceBounds(group);
  if (max === 1) return min === 1 ? "Choose one" : null;
  if (min === 0) return `Choose up to ${max}`;
  if (min === max) return `Choose ${min}`;
  return `Choose ${min} to ${max}`;
}

export const choiceCardClasses = cn(
  "relative flex min-h-11 min-w-0 cursor-pointer items-center gap-3 rounded-control border border-line-strong bg-white px-3.5 py-2.5",
  "transition-colors duration-150 ease-brand hover:border-muted",
  "has-[:checked]:border-espresso has-[:checked]:bg-blush-soft",
  "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-champagne-ink",
  "has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50 has-[:disabled]:hover:border-line-strong",
);

/** The round (radio) or square (checkbox) mark at the start of a choice card. */
export function ChoiceMark({ shape, className }: { shape: "radio" | "checkbox"; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-5 shrink-0 place-items-center border border-muted bg-white text-ivory transition-colors duration-150 ease-brand",
        "peer-checked:border-deep peer-checked:bg-deep [&>svg]:opacity-0 peer-checked:[&>svg]:opacity-100",
        shape === "radio" ? "rounded-full" : "rounded-md",
        className,
      )}
    >
      <Check className="size-3.5" strokeWidth={3} />
    </span>
  );
}

export function OptionGroupField({ group, variantPrice, selection, onChange, error, disabled = false }: Props) {
  const elementId = optionGroupElementId(group.id);
  const hintId = `${elementId}-hint`;
  const errorId = `${elementId}-error`;
  const chosen = selection?.choiceIds ?? [];
  const choices = group.choices.filter((choice) => choice.isActive);
  const bounds = boundsHint(group);
  const boundsId = `${elementId}-bounds`;
  const hint = group.helpText;
  const describedBy = [bounds ? boundsId : null, hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") || undefined;
  const fillPrice = group.kind === "text" || group.kind === "number" || group.kind === "image" ? group.priceDelta : 0;

  let control: ReactNode;

  if (group.kind === "single") {
    control = (
      <div className="grid min-w-0 grid-cols-1 gap-2 xs:grid-cols-2">
        {choices.map((choice) => (
          <label key={choice.id} className={choiceCardClasses}>
            <input
              type="radio"
              name={elementId}
              value={choice.id}
              checked={chosen.includes(choice.id)}
              disabled={disabled}
              onChange={() => onChange({ choiceIds: [choice.id] })}
              className="peer sr-only"
            />
            <ChoiceMark shape="radio" />
            <span className="min-w-0 flex-1 break-anywhere text-[0.9375rem] font-medium leading-snug text-espresso">{choice.label}</span>
            <PriceDelta amount={delta(choice, variantPrice)} />
          </label>
        ))}
      </div>
    );
  } else if (group.kind === "multi" || group.kind === "colour") {
    const { max } = choiceBounds(group);
    const atMax = chosen.length >= max;
    const toggle = (choiceId: string, checked: boolean) => {
      if (!checked) onChange({ choiceIds: chosen.filter((id) => id !== choiceId) });
      // With room for one only, picking another replaces the current choice.
      else if (max === 1) onChange({ choiceIds: [choiceId] });
      else if (!atMax) onChange({ choiceIds: [...chosen, choiceId] });
    };

    control =
      group.kind === "multi" ? (
        <div className="grid min-w-0 grid-cols-1 gap-2 xs:grid-cols-2">
          {choices.map((choice) => {
            const checked = chosen.includes(choice.id);
            return (
              <label key={choice.id} className={choiceCardClasses}>
                <input type="checkbox" checked={checked} disabled={disabled || (!checked && atMax && max > 1)} onChange={(event) => toggle(choice.id, event.target.checked)} className="peer sr-only" />
                <ChoiceMark shape="checkbox" />
                <span className="min-w-0 flex-1 break-anywhere text-[0.9375rem] font-medium leading-snug text-espresso">{choice.label}</span>
                <PriceDelta amount={delta(choice, variantPrice)} />
              </label>
            );
          })}
        </div>
      ) : (
        <div className="flex min-w-0 flex-wrap gap-2">
          {choices.map((choice) => {
            const checked = chosen.includes(choice.id);
            return (
              <label key={choice.id} className={cn(choiceCardClasses, "max-w-full gap-2.5 rounded-full py-1.5 pl-2 pr-4")}>
                <input type="checkbox" checked={checked} disabled={disabled || (!checked && atMax && max > 1)} onChange={(event) => toggle(choice.id, event.target.checked)} className="peer sr-only" />
                <span
                  aria-hidden
                  className="grid size-7 shrink-0 place-items-center rounded-full border border-line-strong text-white [&>svg]:opacity-0 peer-checked:[&>svg]:opacity-100"
                  style={{ backgroundColor: choice.swatch ?? "#EAD8D0" }}
                >
                  {/* The tick sits on any swatch colour: white with a dark outline. */}
                  <Check className="size-4 drop-shadow-[0_0_1.5px_rgb(33_23_20)]" strokeWidth={3} />
                </span>
                <span className="min-w-0 break-anywhere text-[0.9375rem] font-medium leading-snug text-espresso">{choice.label}</span>
                <PriceDelta amount={delta(choice, variantPrice)} />
              </label>
            );
          })}
        </div>
      );
  } else if (group.kind === "text") {
    const limit = group.maxLength ?? DEFAULT_TEXT_LENGTH;
    const text = selection?.text ?? "";
    const length = [...text].length;
    control = (
      <div className="flex min-w-0 flex-col gap-1.5">
        <Input
          id={`${elementId}-input`}
          value={text}
          disabled={disabled}
          autoComplete="off"
          aria-label={group.label}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          aria-required={group.required || undefined}
          // Counted in characters as people see them, the same way the server counts.
          onChange={(event) => onChange({ text: [...event.target.value].slice(0, limit).join("") })}
        />
        <p className="self-end text-xs tabular-nums text-muted" aria-live="polite">
          {length} / {limit}
          <span className="sr-only"> characters used</span>
        </p>
      </div>
    );
  } else if (group.kind === "number") {
    const min = group.min ?? 0;
    const max = group.max ?? 100000;
    control = (
      <div className="flex min-w-0 flex-col gap-1.5">
        <Input
          id={`${elementId}-input`}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="off"
          value={selection?.number === undefined ? "" : String(selection.number)}
          disabled={disabled}
          aria-label={group.label}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          aria-required={group.required || undefined}
          className="max-w-40"
          onChange={(event) => {
            const digits = event.target.value.replace(/\D/g, "").slice(0, 6);
            onChange({ number: digits === "" ? undefined : Number(digits) });
          }}
        />
        <p className="text-xs text-muted">
          Between {min.toLocaleString("en-NG")} and {max.toLocaleString("en-NG")}
        </p>
      </div>
    );
  } else {
    const max = Math.min(HARD_IMAGE_MAX, group.max ?? DEFAULT_IMAGE_MAX);
    control = (
      <ImageUploader<UploadedAsset>
        purpose="cart-reference"
        value={selection?.assets ?? []}
        max={max}
        disabled={disabled}
        onChange={(assets) => onChange({ assets: assets.map(({ provider, publicId, width, height }) => ({ provider, publicId, width, height })) })}
        hint={`Up to ${max} image${max === 1 ? "" : "s"}. Only our team can see them.`}
      />
    );
  }

  return (
    <fieldset id={elementId} aria-describedby={group.kind === "text" || group.kind === "number" ? undefined : describedBy} className="min-w-0 scroll-mt-28">
      <legend className="float-left mb-3 flex w-full min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <span className="min-w-0 break-anywhere font-semibold text-espresso">
          {group.label}
          {group.required ? (
            <span aria-hidden className="text-danger">
              {" *"}
            </span>
          ) : null}
          {group.required ? <span className="sr-only"> (required)</span> : null}
        </span>
        <span className="flex shrink-0 flex-wrap items-baseline gap-x-2 text-xs text-muted">
          {fillPrice > 0 ? <PriceDelta amount={fillPrice} className="text-xs" /> : null}
          {bounds ? <span id={boundsId}>{bounds}</span> : null}
          {group.required ? null : <span>{bounds ? "· Optional" : "Optional"}</span>}
        </span>
      </legend>
      <div className="clear-both flex min-w-0 flex-col gap-2.5">
        {hint ? (
          <p id={hintId} className="-mt-1.5 text-sm text-muted">
            {hint}
            {hint.endsWith(".") ? "" : "."}
          </p>
        ) : null}
        {control}
        {group.kind === "single" && !group.required && chosen.length > 0 ? (
          <button type="button" disabled={disabled} onClick={() => onChange({ choiceIds: [] })} className="-my-1.5 min-h-11 self-start rounded-sm text-sm font-medium text-cocoa underline decoration-line-strong underline-offset-4 hover:text-espresso hover:decoration-espresso">
            Clear choice
          </button>
        ) : null}
        {error ? (
          <p id={errorId} role="alert" className="text-sm font-medium text-danger">
            {error}
          </p>
        ) : null}
      </div>
    </fieldset>
  );
}
