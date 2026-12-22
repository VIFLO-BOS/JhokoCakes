"use client";

import Link from "next/link";
import { Pencil, ShoppingBag, Tag, Trash2, TriangleAlert, X } from "lucide-react";
import { useState, useTransition } from "react";
import { z } from "zod";
import { formatMoney } from "@/lib/money";
import type { ActionResult } from "@/lib/result";
import { cn } from "@/lib/utils";
import { acknowledgePrices, applyCouponCode, removeCouponCode, removeItem, updateItem } from "@/modules/cart/actions";
import type { CartLineView, CartView } from "@/modules/cart/types";
import { MediaImg } from "@/components/brand/media-image";
import { useCart } from "@/components/cart/cart-context";
import { CartTotalsList } from "@/components/checkout/cart-totals";
import { FlowHeader } from "@/components/checkout/flow-header";
import { PANEL, PANEL_TITLE, QUIET_LINK, TEXT_BUTTON, TEXT_LINK, THUMB, WELL } from "@/components/checkout/styles";
import { TextField } from "@/components/forms/field";
import { applyActionErrors, useZodForm } from "@/components/forms/form";
import { QuantityStepper } from "@/components/forms/quantity-stepper";
import { PillButton, PillLink } from "@/components/noir/pill-button";
import { Alert } from "@/components/ui/alert";
import { toast } from "@/components/ui/toaster";

/**
 * The full cart. Every change goes to the server, which answers with the freshly priced cart;
 * the page shows that answer and does no arithmetic of its own.
 */

type Busy = string | null;

const couponSchema = z.object({ code: z.string().trim().min(1, "Enter a promo code").max(30, "That code is too long") });

function Line({
  line,
  busy,
  onQuantity,
  onRemove,
  onAcknowledge,
}: {
  line: CartLineView;
  busy: boolean;
  onQuantity: (quantity: number) => void;
  onRemove: () => void;
  onAcknowledge: () => void;
}) {
  const href = line.slug ? `/product/${line.slug}` : null;
  const editable = Boolean(line.slug) && (line.selections.length > 0 || Boolean(line.variantLabel));
  return (
    <li className={cn("flex gap-3 py-5 transition-opacity duration-200 first:pt-0 last:pb-0 xs:gap-4 sm:gap-5", busy && "opacity-60")} aria-busy={busy || undefined}>
      <div className={cn(THUMB, "size-14 2xs:size-16 xs:size-20 sm:size-24")}>{line.image ? <MediaImg image={line.image} sizes="96px" fill alt="" /> : null}</div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
          <div className="min-w-0">
            {line.categoryName ? <p className="text-sm text-fg-60">{line.categoryName}</p> : null}
            <h2 className="mt-0.5 font-display text-lg leading-snug font-medium break-anywhere text-fg">
              {href ? (
                <Link href={href} className="-my-2.5 inline-block py-2.5 transition-colors duration-200 hover:text-gold-bright">
                  {line.name}
                </Link>
              ) : (
                line.name
              )}
            </h2>
            {line.variantLabel ? <p className="text-[0.9375rem] text-fg-80">{line.variantLabel}</p> : null}
          </div>
          {line.issue ? <p className="text-sm font-medium text-fg-60">Not in total</p> : <p className="price-figures text-lg whitespace-nowrap text-fg">{formatMoney(line.lineTotal)}</p>}
        </div>

        {line.selections.length ? (
          <dl className="mt-2 space-y-0.5 text-sm">
            {line.selections.map((selection) => (
              <div key={selection.groupId} className="flex flex-wrap gap-x-1.5">
                <dt className="text-fg-60">{selection.groupLabel}:</dt>
                <dd className="min-w-0 break-anywhere text-fg-80">
                  {selection.display}
                  {selection.priceDelta > 0 ? <span className="text-fg-60"> (+{formatMoney(selection.priceDelta)})</span> : null}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
        {line.note ? <p className="mt-1.5 text-sm break-anywhere text-fg-80 italic">“{line.note}”</p> : null}

        {line.issue ? (
          <Alert tone="danger" role="status" className="mt-3" title="This item cannot be ordered as it is">
            {line.issue.message}
          </Alert>
        ) : null}
        {line.priceChangedFrom !== null && !line.issue ? (
          <Alert
            tone="warning"
            role="status"
            className="mt-3"
            action={
              <button type="button" onClick={onAcknowledge} disabled={busy} className="inline-flex min-h-11 items-center rounded-full border border-hair-35 px-5 text-[0.9375rem] font-medium text-fg transition-colors duration-200 hover:border-gold-shade disabled:opacity-50">
                Got it
              </button>
            }
          >
            Price changed from {formatMoney(line.priceChangedFrom)} to {formatMoney(line.unitPrice)}.
          </Alert>
        ) : null}

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
          <QuantityStepper value={line.quantity} onChange={onQuantity} min={line.minQty} max={line.maxQty} step={line.qtyStep} disabled={busy || line.issue?.code === "product_unavailable"} label={`Quantity of ${line.name}`} />
          <div className="-mx-2 flex flex-wrap items-center gap-x-1">
            {editable ? (
              <Link href={`/product/${line.slug}?edit=${encodeURIComponent(line.id)}`} className={TEXT_BUTTON}>
                <Pencil className="size-4 shrink-0" aria-hidden />
                Edit options
              </Link>
            ) : null}
            <button type="button" onClick={onRemove} disabled={busy} className={cn(TEXT_BUTTON, "hover:text-danger")}>
              <Trash2 className="size-4 shrink-0" aria-hidden />
              Remove<span className="sr-only"> {line.name}</span>
            </button>
          </div>
        </div>
        {line.quantity > 1 && !line.issue ? <p className="mt-1 text-sm text-fg-60">{formatMoney(line.unitPrice)} each</p> : null}
      </div>
    </li>
  );
}

function PromoCode({ view, busy, run }: { view: CartView; busy: Busy; run: (key: string, task: () => Promise<ActionResult<CartView>>) => Promise<ActionResult<CartView>> }) {
  const form = useZodForm(couponSchema, { defaultValues: { code: "" } });
  const coupon = view.coupon;
  const working = busy === "coupon";

  if (coupon) {
    return (
      <div className={WELL}>
        <div className="flex flex-wrap items-start justify-between gap-x-2">
          <div className="min-w-0 py-2.5">
            <p className="flex items-center gap-1.5 font-medium text-fg">
              <Tag className="size-4 shrink-0 text-gold-bright" aria-hidden />
              <span className="break-anywhere">{coupon.code}</span>
            </p>
            {coupon.description ? <p className="mt-0.5 text-sm break-anywhere text-fg-80">{coupon.description}</p> : null}
          </div>
          <button type="button" disabled={working} aria-busy={working || undefined} onClick={() => void run("coupon", () => removeCouponCode())} className={cn(TEXT_BUTTON, "-mr-2")}>
            <X className="size-4 shrink-0" aria-hidden />
            {working ? "Removing…" : "Remove"}
            <span className="sr-only"> promo code</span>
          </button>
        </div>
        {coupon.problem ? (
          <p role="status" className="mt-1 flex items-start gap-1.5 text-sm font-medium text-warning">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span className="min-w-0 break-anywhere">{coupon.problem}</span>
          </p>
        ) : coupon.freeDelivery ? (
          <p className="mt-1 text-sm text-success">Free delivery applies at checkout.</p>
        ) : null}
      </div>
    );
  }

  const submit = form.handleSubmit(async (values) => {
    const result = await run("coupon", () => applyCouponCode(values));
    if (!result.ok) applyActionErrors(form, { ...result, fieldErrors: result.fieldErrors ?? { code: [result.message] } });
    else form.reset({ code: "" });
  });

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-2">
      <TextField form={form} name="code" label="Promo code" autoComplete="off" autoCapitalize="characters" spellCheck={false} className="min-w-0" />
      <PillButton type="submit" variant="ghost" full="always" disabled={working} aria-busy={working || undefined}>
        {working ? "Applying…" : "Apply code"}
      </PillButton>
    </form>
  );
}

export function CartScreen({ initial }: { initial: CartView }) {
  const cart = useCart();
  const [view, setView] = useState(initial);
  const [busy, setBusy] = useState<Busy>(null);
  const [, start] = useTransition();

  const run = (key: string, task: () => Promise<ActionResult<CartView>>): Promise<ActionResult<CartView>> =>
    new Promise((resolve) => {
      setBusy(key);
      start(async () => {
        const result = await task();
        setBusy(null);
        if (result.ok) {
          setView(result.data);
          cart.setCount(result.data.itemCount);
        } else if (key !== "coupon") {
          toast.error(result.message);
        }
        resolve(result);
      });
    });

  if (view.lines.length === 0) {
    return (
      <>
        <FlowHeader tag="Cart" title="Your cart" />
        <div className={cn(PANEL, "mt-8 flex flex-col items-center px-4 py-12 text-center sm:py-16")}>
          <span aria-hidden className="grid size-14 place-items-center rounded-full border border-hair-10 bg-noir-tile text-fg-80">
            <ShoppingBag className="size-6" strokeWidth={1.5} />
          </span>
          <p className={cn(PANEL_TITLE, "mt-5")}>Your cart is empty</p>
          <p className="mt-2 max-w-sm text-fg-60">Cakes, small chops and drinks are all made to order. Start with the menu.</p>
          <div className="mt-6 w-full xs:w-auto">
            <PillLink href="/shop">Browse the menu</PillLink>
          </div>
        </div>
      </>
    );
  }

  const units = view.itemCount;
  const issues = view.lines.filter((line) => line.issue).length;
  const reason = view.canCheckout ? null : issues > 0 ? `${issues === 1 ? "One item needs" : `${issues} items need`} attention before you can check out. Remove ${issues === 1 ? "it" : "them"} or change the options.` : "Add something to your cart to check out.";

  return (
    <>
      <FlowHeader tag="Cart" title="Your cart" aside={`${units} ${units === 1 ? "item" : "items"}`} />
      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-8 xl:grid-cols-[minmax(0,1fr)_25rem] xl:gap-10">
        <div className="min-w-0">
          {issues > 0 ? (
            <Alert tone="danger" role="status" className="mb-4" icon={<TriangleAlert aria-hidden className="size-5" />}>
              {issues === 1 ? "One item" : `${issues} items`} in your cart can no longer be ordered as {issues === 1 ? "it is" : "they are"}. {issues === 1 ? "It is" : "They are"} left out of the total below.
            </Alert>
          ) : null}
          <ul className={cn(PANEL, "divide-y divide-hair-10")}>
            {view.lines.map((line) => (
              <Line
                key={line.id}
                line={line}
                busy={busy === line.id || busy === "ack"}
                onQuantity={(quantity) => void run(line.id, () => updateItem({ itemId: line.id, quantity }))}
                onRemove={() => void run(line.id, () => removeItem({ itemId: line.id }))}
                onAcknowledge={() => void run("ack", () => acknowledgePrices())}
              />
            ))}
          </ul>
          <Link href="/shop" className={cn(QUIET_LINK, "mt-4")}>
            Continue shopping
          </Link>
        </div>

        <aside aria-labelledby="cart-summary-title" className="min-w-0 lg:sticky lg:top-6 lg:self-start">
          <div className={cn(PANEL, "glow-foot")}>
            <h2 id="cart-summary-title" className={PANEL_TITLE}>
              Summary
            </h2>
            <div className="mt-5">
              <PromoCode view={view} busy={busy} run={run} />
            </div>
            <CartTotalsList className="mt-6" totals={view.totals} coupon={view.coupon} delivery={{ label: "Delivery", pending: "Calculated at checkout" }} />
            <div className="mt-6">
              {view.canCheckout ? (
                <PillLink href="/checkout" full="always">
                  Checkout
                </PillLink>
              ) : (
                <>
                  <PillButton full="always" disabled aria-describedby="checkout-blocked">
                    Checkout
                  </PillButton>
                  <p id="checkout-blocked" className="mt-2.5 text-sm text-danger">
                    {reason}
                  </p>
                </>
              )}
            </div>
            {!cart.user ? (
              <p className="mt-4 text-sm text-fg-60">
                Have an account?{" "}
                <Link href="/login?next=%2Fcheckout" className={TEXT_LINK}>
                  Sign in
                </Link>{" "}
                to use your saved details.
              </p>
            ) : null}
          </div>
        </aside>
      </div>
    </>
  );
}
