"use client";

import { Check, CircleAlert } from "lucide-react";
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
 * radio pills, checkbox pills with a limit, colour swatches, a short text, a number, or reference photos.
 */

/** Matches the pricing engine's defaults for groups that do not set their own limits. */
const DEFAULT_TEXT_LENGTH = 120;
const DEFAULT_IMAGE_MAX = 3;
const HARD_IMAGE_MAX = 5;

/** A typed answer: the storefront's field, a 48px well with a clear border. */
const FIELD = "h-12 border-hair-35 bg-noir-sunken text-fg placeholder:text-fg-45";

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
  return <span className={`price-figures ${cn("shrink-0 text-[0.9375rem] leading-[1.3] whitespace-nowrap text-fg-80", className)}`}>+{formatMoney(amount)}</span>;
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

/**
 * A choice: the storefront's ghost pill, 44px at least. A one-line choice is a true pill; one that
 * wraps keeps the same 22px corners. Chosen, it takes a gold border and a lighter fill, and its
 * mark fills with a tick, so the choice never rests on colour alone.
 */
export const choicePillClasses = cn(
  "relative flex min-h-11 min-w-0 cursor-pointer items-center gap-3 rounded-[1.375rem] border border-hair-16 bg-fg/5 px-3.5 py-2.5 text-fg-80",
  "transition-colors duration-200 hover:border-hair-gold-strong",
  "has-[:checked]:border-gold-bright has-[:checked]:bg-noir-tile has-[:checked]:text-fg",
  "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-gold-bright",
  "has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50 has-[:disabled]:hover:border-hair-16",
);

/** Choices sit one per row in a narrow column and two per row once the column is 512px wide. The element around them must be a container. */
export const choiceGridClasses = "grid min-w-0 grid-cols-1 gap-2 @lg:grid-cols-2";

/** The label inside a choice pill. */
export const choiceLabelClasses = "min-w-0 flex-1 leading-[1.3] font-medium break-anywhere";

/** The round (radio) or square (checkbox) mark at the start of a choice pill: an empty outline, or the gold metal with a dark tick when chosen. */
export function ChoiceMark({ shape, className }: { shape: "radio" | "checkbox"; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-5 shrink-0 place-items-center border border-hair-35 text-gold-ink transition-colors duration-200",
        "peer-checked:border-transparent peer-checked:btn-gold [&>svg]:opacity-0 peer-checked:[&>svg]:opacity-100",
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
      <div className={choiceGridClasses}>
        {choices.map((choice) => (
          <label key={choice.id} className={choicePillClasses}>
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
            <span className={choiceLabelClasses}>{choice.label}</span>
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
        <div className={choiceGridClasses}>
          {choices.map((choice) => {
            const checked = chosen.includes(choice.id);
            return (
              <label key={choice.id} className={choicePillClasses}>
                <input type="checkbox" checked={checked} disabled={disabled || (!checked && atMax && max > 1)} onChange={(event) => toggle(choice.id, event.target.checked)} className="peer sr-only" />
                <ChoiceMark shape="checkbox" />
                <span className={choiceLabelClasses}>{choice.label}</span>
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
              <label key={choice.id} className={cn(choicePillClasses, "max-w-full gap-2.5 py-1.5 pr-4 pl-2")}>
                <input type="checkbox" checked={checked} disabled={disabled || (!checked && atMax && max > 1)} onChange={(event) => toggle(choice.id, event.target.checked)} className="peer sr-only" />
                <span
                  aria-hidden
                  className="grid size-7 shrink-0 place-items-center rounded-full border border-hair-35 text-[#fff] [&>svg]:opacity-0 peer-checked:[&>svg]:opacity-100"
                  style={{ backgroundColor: choice.swatch ?? "#EAD8D0" }}
                >
                  {/* The tick sits on any swatch colour: white with a dark outline. */}
                  <Check className="size-4 drop-shadow-[0_0_1.5px_rgb(10_7_3)]" strokeWidth={3} />
                </span>
                <span className="min-w-0 leading-[1.3] font-medium break-anywhere">{choice.label}</span>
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
          className={FIELD}
          // Counted in characters as people see them, the same way the server counts.
          onChange={(event) => onChange({ text: [...event.target.value].slice(0, limit).join("") })}
        />
        <p className="self-end text-sm text-fg-60 tabular-nums" aria-live="polite">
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
          className={cn(FIELD, "max-w-40")}
          onChange={(event) => {
            const digits = event.target.value.replace(/\D/g, "").slice(0, 6);
            onChange({ number: digits === "" ? undefined : Number(digits) });
          }}
        />
        <p className="text-sm text-fg-60">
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
        <span className="min-w-0 font-medium break-anywhere text-fg">
          {group.label}
          {group.required ? (
            <span aria-hidden className="text-danger">
              {" *"}
            </span>
          ) : null}
          {group.required ? <span className="sr-only"> (required)</span> : null}
        </span>
        <span className="flex shrink-0 flex-wrap items-baseline gap-x-2 text-sm text-fg-60">
          {fillPrice > 0 ? <PriceDelta amount={fillPrice} className="text-sm text-fg-60" /> : null}
          {bounds ? <span id={boundsId}>{bounds}</span> : null}
          {group.required ? null : <span>{bounds ? "· Optional" : "Optional"}</span>}
        </span>
      </legend>
      <div className="@container clear-both flex min-w-0 flex-col gap-2.5">
        {hint ? (
          <p id={hintId} className="-mt-1.5 text-sm text-fg-60">
            {hint}
            {hint.endsWith(".") ? "" : "."}
          </p>
        ) : null}
        {control}
        {group.kind === "single" && !group.required && chosen.length > 0 ? (
          <button type="button" disabled={disabled} onClick={() => onChange({ choiceIds: [] })} className="-my-1.5 min-h-11 self-start rounded-[4px] text-fg-60 underline decoration-hair-35 underline-offset-4 transition-colors duration-200 hover:text-gold-bright hover:decoration-gold-bright disabled:opacity-50">
            Clear choice
          </button>
        ) : null}
        {error ? (
          <p id={errorId} role="alert" className="flex min-w-0 items-start gap-2 font-medium text-danger">
            <CircleAlert aria-hidden className="mt-[0.1875rem] size-4 shrink-0" strokeWidth={1.75} />
            <span className="min-w-0 break-anywhere">{error}</span>
          </p>
        ) : null}
      </div>
    </fieldset>
  );
}
