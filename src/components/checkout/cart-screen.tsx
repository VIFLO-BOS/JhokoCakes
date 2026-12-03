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
import { ArrowButton, ArrowLink } from "@/components/brand/arrow-button";
import { MediaImg } from "@/components/brand/media-image";
import { useCart } from "@/components/cart/cart-context";
import { CartTotalsList } from "@/components/checkout/cart-totals";
import { EmptyState } from "@/components/data/empty-state";
import { TextField } from "@/components/forms/field";
import { applyActionErrors, useZodForm } from "@/components/forms/form";
import { QuantityStepper } from "@/components/forms/quantity-stepper";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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
    <li className={cn("flex gap-3 py-5 first:pt-0 last:pb-0 xs:gap-4 sm:gap-5", busy && "opacity-60")} aria-busy={busy || undefined}>
      <div className="relative size-16 shrink-0 overflow-hidden rounded-control bg-blush xs:size-20 sm:size-24">
        {line.image ? <MediaImg image={line.image} sizes="96px" fill alt="" /> : null}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
          <div className="min-w-0">
            {line.categoryName ? <p className="text-eyebrow text-muted">{line.categoryName}</p> : null}
            <h2 className="mt-0.5 font-semibold leading-snug break-anywhere text-espresso">
              {href ? (
                <Link href={href} className="hover:underline">
                  {line.name}
                </Link>
              ) : (
                line.name
              )}
            </h2>
            {line.variantLabel ? <p className="text-sm text-cocoa">{line.variantLabel}</p> : null}
          </div>
          {line.issue ? (
            <p className="text-sm font-medium text-muted">Not in total</p>
          ) : (
            <p className="price-figures whitespace-nowrap text-espresso">{formatMoney(line.lineTotal)}</p>
          )}
        </div>

        {line.selections.length ? (
          <dl className="mt-2 space-y-0.5 text-sm">
            {line.selections.map((selection) => (
              <div key={selection.groupId} className="flex flex-wrap gap-x-1.5">
                <dt className="text-muted">{selection.groupLabel}:</dt>
                <dd className="min-w-0 break-anywhere text-cocoa">
                  {selection.display}
                  {selection.priceDelta > 0 ? <span className="text-muted"> (+{formatMoney(selection.priceDelta)})</span> : null}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
        {line.note ? <p className="mt-1.5 text-sm italic break-anywhere text-cocoa">“{line.note}”</p> : null}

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
              <Button size="sm" variant="secondary" onClick={onAcknowledge} disabled={busy}>
                Got it
              </Button>
            }
          >
            Price changed from {formatMoney(line.priceChangedFrom)} to {formatMoney(line.unitPrice)}.
          </Alert>
        ) : null}

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <QuantityStepper value={line.quantity} onChange={onQuantity} min={line.minQty} max={line.maxQty} step={line.qtyStep} disabled={busy || line.issue?.code === "product_unavailable"} label={`Quantity of ${line.name}`} />
          <div className="flex flex-wrap items-center gap-x-1">
            {editable ? (
              <Link href={`/product/${line.slug}?edit=${encodeURIComponent(line.id)}`} className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-sm font-medium text-espresso hover:bg-ivory-deep">
                <Pencil className="size-4" aria-hidden />
                Edit options
              </Link>
            ) : null}
            <button type="button" onClick={onRemove} disabled={busy} className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-sm font-medium text-cocoa hover:bg-ivory-deep hover:text-danger disabled:opacity-50">
              <Trash2 className="size-4" aria-hidden />
              Remove<span className="sr-only"> {line.name}</span>
            </button>
          </div>
        </div>
        {line.quantity > 1 && !line.issue ? <p className="mt-1 text-xs text-muted">{formatMoney(line.unitPrice)} each</p> : null}
      </div>
    </li>
  );
}

function PromoCode({ view, busy, run }: { view: CartView; busy: Busy; run: (key: string, task: () => Promise<ActionResult<CartView>>) => Promise<ActionResult<CartView>> }) {
  const form = useZodForm(couponSchema, { defaultValues: { code: "" } });
  const coupon = view.coupon;

  if (coupon) {
    return (
      <div className="rounded-control border border-line bg-ivory p-3.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 font-semibold text-espresso">
              <Tag className="size-4 shrink-0" aria-hidden />
              <span className="break-anywhere">{coupon.code}</span>
            </p>
            {coupon.description ? <p className="mt-0.5 text-sm text-cocoa">{coupon.description}</p> : null}
          </div>
          <Button size="sm" variant="ghost" loading={busy === "coupon"} onClick={() => void run("coupon", () => removeCouponCode())}>
            <X aria-hidden />
            Remove
          </Button>
        </div>
        {coupon.problem ? (
          <p role="status" className="mt-2 text-sm font-medium text-warning">
            {coupon.problem}
          </p>
        ) : coupon.freeDelivery ? (
          <p className="mt-2 text-sm text-success">Free delivery applies at checkout.</p>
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
    <form onSubmit={submit} noValidate className="flex flex-col gap-2 xs:flex-row xs:items-start">
      <TextField form={form} name="code" label="Promo code" autoComplete="off" autoCapitalize="characters" spellCheck={false} className="min-w-0 flex-1" />
      <Button type="submit" variant="secondary" loading={busy === "coupon"} className="xs:mt-[1.625rem]">
        Apply
      </Button>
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
      <div className="mx-auto max-w-xl">
        <h1 className="text-h2 mb-6 text-center">Your cart</h1>
        <EmptyState
          icon={<ShoppingBag />}
          title="Your cart is empty"
          description="Cakes, small chops and drinks are all made to order. Find something to celebrate with."
          action={<ArrowLink href="/shop">Browse the menu</ArrowLink>}
        />
      </div>
    );
  }

  const units = view.itemCount;
  const issues = view.lines.filter((line) => line.issue).length;
  const reason = view.canCheckout ? null : issues > 0 ? `${issues === 1 ? "One item needs" : `${issues} items need`} attention before you can check out. Remove ${issues === 1 ? "it" : "them"} or change the options.` : "Add something to your cart to check out.";

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-10 xl:grid-cols-[minmax(0,1fr)_25rem]">
      <div className="min-w-0">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
          <h1 className="text-h2">Your cart</h1>
          <p className="text-cocoa">
            {units} {units === 1 ? "item" : "items"}
          </p>
        </div>
        {issues > 0 ? (
          <Alert tone="danger" role="status" className="mb-4" icon={<TriangleAlert aria-hidden className="size-5" />}>
            {issues === 1 ? "One item" : `${issues} items`} in your cart can no longer be ordered as {issues === 1 ? "it is" : "they are"}. {issues === 1 ? "It is" : "They are"} left out of the total below.
          </Alert>
        ) : null}
        <ul className="divide-y divide-line rounded-card bg-white p-4 shadow-card 2xs:p-5 sm:p-7">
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
        <Link href="/shop" className="mt-5 inline-flex min-h-11 items-center text-sm font-medium text-espresso underline decoration-line-strong underline-offset-4 hover:decoration-espresso">
          Continue shopping
        </Link>
      </div>

      <aside aria-labelledby="cart-summary-title" className="min-w-0 lg:sticky lg:top-6 lg:self-start">
        <div className="rounded-card bg-white p-4 shadow-card 2xs:p-5 sm:p-7">
          <h2 id="cart-summary-title" className="text-h3">
            Summary
          </h2>
          <div className="mt-5">
            <PromoCode view={view} busy={busy} run={run} />
          </div>
          <CartTotalsList className="mt-5" totals={view.totals} coupon={view.coupon} delivery={{ label: "Delivery", pending: "Calculated at checkout" }} />
          <div className="mt-6">
            {view.canCheckout ? (
              <ArrowLink href="/checkout" size="lg" fullWidth>
                Checkout
              </ArrowLink>
            ) : (
              <>
                <ArrowButton size="lg" fullWidth disabled aria-describedby="checkout-blocked">
                  Checkout
                </ArrowButton>
                <p id="checkout-blocked" className="mt-2.5 text-sm text-danger">
                  {reason}
                </p>
              </>
            )}
          </div>
          {!cart.user ? (
            <p className="mt-4 text-sm text-cocoa">
              Have an account?{" "}
              <Link href="/login?next=%2Fcheckout" className="font-medium text-espresso underline underline-offset-4">
                Sign in
              </Link>{" "}
              to use your saved details.
            </p>
          ) : null}
        </div>
      </aside>
    </div>
  );
}
