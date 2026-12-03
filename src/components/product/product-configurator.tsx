"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { ProductType } from "@/modules/catalog/types";
import { ArrowButton } from "@/components/brand/arrow-button";
import { Money } from "@/components/data/money";
import { QuantityStepper } from "@/components/forms/quantity-stepper";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { stockFor, variantFacts } from "@/components/product/availability";
import { BUY_PROBLEM_ID, useBuy } from "@/components/product/buy-context";
import { ChoiceMark, OptionGroupField, choiceCardClasses } from "@/components/product/option-group-field";

/**
 * The product configurator: size, every option that applies to it, quantity, an optional note,
 * and the add-to-cart action. Below `lg` the action lives in a bar fixed to the bottom of the
 * screen; from `lg` it sits under the options.
 */

const VARIANT_LEGEND: Record<ProductType, string> = { cake: "Size", small_chops: "Pack", drink: "Size", other: "Option" };
const NOTE_LIMIT = 500;

function VariantPicker() {
  const { product, variants, variant, chooseVariant, liveStock, pending } = useBuy();
  const stocked = product.availability.mode === "stocked";

  if (variants.length <= 1) {
    const only = variants[0];
    const facts = only ? variantFacts(only) : "";
    if (!only) return null;
    return (
      <p className="text-sm text-cocoa">
        <span className="font-semibold text-espresso">{only.label}</span>
        {facts ? ` · ${facts}` : ""}
      </p>
    );
  }

  return (
    <fieldset className="min-w-0">
      <legend className="mb-3 font-semibold text-espresso">{VARIANT_LEGEND[product.type]}</legend>
      <div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,9.5rem),1fr))] gap-2">
        {variants.map((candidate) => {
          const facts = variantFacts(candidate);
          const soldOut = stocked && stockFor(candidate, liveStock) <= 0;
          const selected = candidate.id === variant?.id;
          return (
            <label key={candidate.id} className={cn(choiceCardClasses, "flex-col items-stretch gap-1 py-3")}>
              <input
                type="radio"
                name="variant"
                value={candidate.id}
                checked={selected}
                disabled={pending || (soldOut && !selected)}
                onChange={() => chooseVariant(candidate.id)}
                className="peer sr-only"
              />
              <ChoiceMark shape="radio" className="absolute right-3 top-3" />
              <span className="min-w-0 break-anywhere pr-7 font-semibold leading-snug text-espresso">{candidate.label}</span>
              {facts ? <span className="text-sm leading-snug text-cocoa">{facts}</span> : null}
              <span className="mt-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <Money amount={candidate.price} className="text-[0.9375rem] text-espresso" />
                {soldOut ? (
                  <Badge tone="neutral" size="sm">
                    Sold out
                  </Badge>
                ) : null}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function QuantityHint({ minQty, qtyStep, maxQuantity }: { minQty: number; qtyStep: number; maxQuantity: number }) {
  const parts: string[] = [];
  if (minQty > 1) parts.push(`Minimum ${minQty}`);
  if (qtyStep > 1) parts.push(`sold in steps of ${qtyStep}`);
  parts.push(`${parts.length ? "up" : "Up"} to ${maxQuantity} per order`);
  return <p className="text-xs text-muted">{parts.join(", ")}</p>;
}

/** Keeps the page's last lines clear of the fixed bar by padding the document by the bar's height. */
function useBodyClearance() {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = bar.current;
    if (!element) return;
    const apply = () => {
      // Zero when the bar is hidden (from `lg` up).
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
    <div className="flex min-w-0 flex-col gap-7">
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
            <Button asChild variant="secondary" size="sm">
              <Link href="/cart">Back to cart</Link>
            </Button>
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
          <Label htmlFor="buy-quantity" className="text-base font-semibold">
            Quantity
          </Label>
          <QuantityStepper id="buy-quantity" value={quantity} onChange={buy.setQuantity} min={minQty} max={maxQuantity} step={qtyStep} disabled={blocked || pending || loadingEdit} label={`Quantity of ${product.name}`} />
        </div>
        <QuantityHint minQty={minQty} qtyStep={qtyStep} maxQuantity={maxQuantity} />
      </div>

      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3">
          <Label htmlFor="buy-note" className="text-base font-semibold">
            Note for the bakery
          </Label>
          <span className="text-xs text-muted">Optional</span>
        </div>
        <Textarea
          id="buy-note"
          value={note}
          maxLength={NOTE_LIMIT}
          disabled={pending || loadingEdit}
          aria-describedby="buy-note-hint"
          placeholder="Anything we should know about this item?"
          className="min-h-20"
          onChange={(event) => buy.setNote(event.target.value.slice(0, NOTE_LIMIT))}
        />
        <p id="buy-note-hint" className="flex flex-wrap justify-between gap-x-3 text-xs text-muted">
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

      {/* From `lg`: the action under the options. */}
      <div className="hidden min-w-0 flex-col gap-3 rounded-card bg-white p-5 shadow-card lg:flex">
        <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <span className="text-sm font-medium text-cocoa">
            Total
            {quantity > 1 && priced ? <span className="text-muted">{` · ${quantity} × ${formatMoney(priced.unitPrice)}`}</span> : null}
          </span>
          <Money amount={total} className="text-2xl text-espresso" />
        </div>
        <ArrowButton size="lg" fullWidth onClick={buy.submit} disabled={actionDisabled} aria-busy={pending || undefined}>
          {actionLabel}
        </ArrowButton>
        <p className="text-xs text-muted">You choose delivery or pickup, and the date, at checkout.</p>
      </div>

      {/* Below `lg`: the same action in a bar fixed to the bottom of the screen. */}
      <div ref={bar} className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-overlay lg:hidden">
        <div className="mx-auto flex max-w-2xl min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="flex min-w-0 flex-col leading-tight">
            <span className="text-xs font-medium text-cocoa">{quantity > 1 ? `Total for ${quantity}` : "Total"}</span>
            <Money amount={total} className="text-lg text-espresso" />
          </p>
          <ArrowButton onClick={buy.submit} disabled={actionDisabled} aria-busy={pending || undefined} className="min-w-[min(100%,9.5rem)] flex-1 xs:max-w-64">
            {actionLabel}
          </ArrowButton>
        </div>
      </div>
    </div>
  );
}
