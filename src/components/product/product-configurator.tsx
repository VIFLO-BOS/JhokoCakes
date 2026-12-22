"use client";

import { ShoppingBag } from "lucide-react";
import { useEffect, useRef } from "react";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { ProductType } from "@/modules/catalog/types";
import { QuantityStepper } from "@/components/forms/quantity-stepper";
import { PillLink } from "@/components/noir/pill-button";
import { Alert } from "@/components/ui/alert";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { stockFor, variantFacts } from "@/components/product/availability";
import { BUY_PROBLEM_ID, useBuy } from "@/components/product/buy-context";
import { ChoiceMark, OptionGroupField, choiceGridClasses, choiceLabelClasses, choicePillClasses } from "@/components/product/option-group-field";

/**
 * The product configurator: size, every option that applies to it, quantity, an optional note,
 * and the add-to-cart action. Below 810px the action lives in a bar fixed to the bottom of the
 * screen; from 810px it sits in a panel under the options. Only one of the two is ever shown, so
 * the page has one gold button.
 */

const VARIANT_LEGEND: Record<ProductType, string> = { cake: "Size", small_chops: "Pack", drink: "Size", other: "Option" };
const NOTE_LIMIT = 500;

/** A field's name, set like an option group's legend. */
const FIELD_LABEL = "text-base font-medium text-fg";
/** Small print under a field. */
const FINE = "text-sm text-fg-60";

function VariantPicker() {
  const { product, variants, variant, chooseVariant, liveStock, pending } = useBuy();
  const stocked = product.availability.mode === "stocked";

  if (variants.length <= 1) {
    const only = variants[0];
    const facts = only ? variantFacts(only) : "";
    if (!only) return null;
    return (
      <p className="text-fg-60">
        <span className="font-medium text-fg">{only.label}</span>
        {facts ? ` · ${facts}` : ""}
      </p>
    );
  }

  return (
    <fieldset className="min-w-0">
      <legend className="mb-3 font-medium text-fg">{VARIANT_LEGEND[product.type]}</legend>
      <div className="@container min-w-0">
        <div className={choiceGridClasses}>
          {variants.map((candidate) => {
            const facts = variantFacts(candidate);
            const soldOut = stocked && stockFor(candidate, liveStock) <= 0;
            const selected = candidate.id === variant?.id;
            return (
              <label key={candidate.id} className={choicePillClasses}>
                <input
                  type="radio"
                  name="variant"
                  value={candidate.id}
                  checked={selected}
                  disabled={pending || (soldOut && !selected)}
                  onChange={() => chooseVariant(candidate.id)}
                  className="peer sr-only"
                />
                <ChoiceMark shape="radio" />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className={choiceLabelClasses}>{candidate.label}</span>
                  {facts ? <span className="text-sm leading-[1.3] text-fg-60">{facts}</span> : null}
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  <span className="price-figures text-base leading-[1.3] whitespace-nowrap">{formatMoney(candidate.price)}</span>
                  {soldOut ? <span className="rounded-full border border-hair-35 px-2 text-sm leading-[1.4] tracking-normal whitespace-nowrap text-fg-80">Sold out</span> : null}
                </span>
              </label>
            );
          })}
        </div>
      </div>
    </fieldset>
  );
}

function QuantityHint({ minQty, qtyStep, maxQuantity }: { minQty: number; qtyStep: number; maxQuantity: number }) {
  const parts: string[] = [];
  if (minQty > 1) parts.push(`Minimum ${minQty}`);
  if (qtyStep > 1) parts.push(`sold in steps of ${qtyStep}`);
  parts.push(`${parts.length ? "up" : "Up"} to ${maxQuantity} per order`);
  return <p className={FINE}>{parts.join(", ")}</p>;
}

/** Keeps the page's last lines clear of the fixed bar by padding the document by the bar's height. */
function useBodyClearance() {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = bar.current;
    if (!element) return;
    const apply = () => {
      // Zero when the bar is hidden (from 810px up).
      const height = element.offsetHeight;
      document.body.style.paddingBottom = height > 0 ? `${height}px` : "";
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(element);
    return () => {
      observer.disconnect();
      document.body.style.paddingBottom = "";
    };
  }, []);
  return bar;
}

/**
 * The page's one filled gold button. It is the storefront pill with a bag in place of the arrow:
 * on the cards a bag means "adds now" and an arrow means "opens the product", and this adds now.
 * The label is written twice for the roll on hover, as in `PillButton`.
 */
function BuyButton({ label, disabled, busy, onClick, className }: { label: string; disabled: boolean; busy: boolean; onClick: () => void; className?: string }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-busy={busy || undefined} className={cn("btn btn-gold px-4 py-2.5 2xs:px-8", className)}>
      <ShoppingBag aria-hidden className="size-[1.125rem] shrink-0" strokeWidth={1.75} />
      <span className="label-roll">
        <span>{label}</span>
        <span aria-hidden="true">{label}</span>
      </span>
    </button>
  );
}

export function ProductConfigurator() {
  const buy = useBuy();
  const { product, variant, groups, selections, quantity, note, priced, status, problem, edit, pending, maxQuantity } = buy;
  const bar = useBodyClearance();
  const { minQty, qtyStep } = product.availability;

  const loadingEdit = edit.status === "loading";
  const editing = edit.status === "ready";
  const blocked = !status.purchasable || !variant;
  const total = priced?.lineTotal ?? (variant ? variant.price * quantity : product.minPrice);
  const actionLabel = blocked ? status.label : loadingEdit ? "Loading your choices…" : pending ? (editing ? "Saving…" : "Adding…") : editing ? "Save changes" : "Add to cart";
  const actionDisabled = blocked || loadingEdit || pending;
  const generalProblem = problem && !problem.groupId ? problem.message : null;

  return (
    <div className="flex min-w-0 flex-col gap-8">
      {loadingEdit ? (
        <Alert tone="neutral" role="status">
          Loading the choices you saved in your cart…
        </Alert>
      ) : null}
      {editing ? (
        <Alert
          tone="info"
          title="You are editing an item in your cart"
          action={
            <PillLink href="/cart" variant="ghost" full={false}>
              Back to cart
            </PillLink>
          }
        >
          Change anything below, then save. Your cart is updated with the new price.
        </Alert>
      ) : null}
      {edit.status === "missing" ? (
        <Alert tone="warning" role="status">
          We could not find that item in your cart, so anything you add here will be a new item.
        </Alert>
      ) : null}

      <VariantPicker />

      {variant
        ? groups.map((group) => (
            <OptionGroupField
              key={group.id}
              group={group}
              variantPrice={variant.price}
              selection={selections.find((selection) => selection.groupId === group.id)}
              onChange={(value) => buy.setSelection(group.id, value)}
              error={problem?.groupId === group.id ? problem.message : undefined}
              disabled={pending || loadingEdit}
            />
          ))
        : null}

      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <Label htmlFor="buy-quantity" className={FIELD_LABEL}>
            Quantity
          </Label>
          <QuantityStepper id="buy-quantity" value={quantity} onChange={buy.setQuantity} min={minQty} max={maxQuantity} step={qtyStep} disabled={blocked || pending || loadingEdit} label={`Quantity of ${product.name}`} />
        </div>
        <QuantityHint minQty={minQty} qtyStep={qtyStep} maxQuantity={maxQuantity} />
      </div>

      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3">
          <Label htmlFor="buy-note" className={FIELD_LABEL}>
            Note for the bakery
          </Label>
          <span className={FINE}>Optional</span>
        </div>
        <Textarea
          id="buy-note"
          value={note}
          maxLength={NOTE_LIMIT}
          disabled={pending || loadingEdit}
          aria-describedby="buy-note-hint"
          placeholder="Anything we should know about this item?"
          className="min-h-20 border-hair-35 bg-noir-sunken text-fg placeholder:text-fg-45"
          onChange={(event) => buy.setNote(event.target.value.slice(0, NOTE_LIMIT))}
        />
        <p id="buy-note-hint" className={cn(FINE, "flex flex-wrap justify-between gap-x-3")}>
          <span>Allergies and delivery instructions are asked at checkout.</span>
          <span className="tabular-nums">
            {note.length} / {NOTE_LIMIT}
          </span>
        </p>
      </div>

      <div id={BUY_PROBLEM_ID} className="scroll-mt-28 empty:hidden">
        {generalProblem ? (
          <Alert tone="danger" role="alert">
            {generalProblem}
          </Alert>
        ) : null}
      </div>

      {/* From 810px: the action in a panel under the options. */}
      <div className="card-noir glow-foot hidden min-w-0 flex-col gap-4 p-5 min-[50.625rem]:flex min-[67.5rem]:p-6">
        <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <span className="text-fg-60">
            Total
            {quantity > 1 && priced ? ` · ${quantity} × ${formatMoney(priced.unitPrice)}` : null}
          </span>
          <span className="price-figures text-2xl leading-[1.2] whitespace-nowrap text-fg">{formatMoney(total)}</span>
        </div>
        <BuyButton label={actionLabel} disabled={actionDisabled} busy={pending} onClick={buy.submit} className="w-full" />
        <p className={FINE}>You choose delivery or pickup, and the date, at checkout.</p>
      </div>

      {/* Below 810px: the same action in a bar fixed to the bottom of the screen. The button is the full width of a phone and sits beside the total from 480px. */}
      <div ref={bar} className="fixed inset-x-0 bottom-0 z-30 border-t border-hair-12 bg-noir-raised px-(--gutter) pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] min-[50.625rem]:hidden">
        <div className="mx-auto flex max-w-2xl min-w-0 flex-col gap-2 xs:flex-row xs:items-center xs:justify-between xs:gap-4">
          <p className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 xs:flex-col xs:items-start">
            <span className={FINE}>{quantity > 1 ? `Total for ${quantity}` : "Total"}</span>
            <span className="price-figures text-lg leading-[1.2] whitespace-nowrap text-fg">{formatMoney(total)}</span>
          </p>
          <BuyButton label={actionLabel} disabled={actionDisabled} busy={pending} onClick={buy.submit} className="w-full xs:w-auto xs:min-w-64 xs:flex-1 xs:max-w-80" />
        </div>
      </div>
    </div>
  );
}
