"use client";

import Link from "next/link";
import { ShoppingBag, Tag, Trash2, TriangleAlert } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { getCart, removeItem, updateItem } from "@/modules/cart/actions";
import type { CartLineView, CartView } from "@/modules/cart/types";
import { MediaImg } from "@/components/brand/media-image";
import { useCart } from "@/components/cart/cart-context";
import { QuantityStepper } from "@/components/forms/quantity-stepper";
import { PillLink } from "@/components/noir/pill-button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";

/**
 * The mini-cart: a side drawer (full-screen on phones) that opens when something is added.
 * It shows what the server priced; quantity changes go to the server and the drawer shows
 * the server's answer.
 *
 * The drawer is drawn into <body>, outside the page's own wrapper, so it names its colours
 * itself: a raised panel, hairline rows, plain figures, one gold button.
 */

function Line({ line, busy, onQuantity, onRemove }: { line: CartLineView; busy: boolean; onQuantity: (quantity: number) => void; onRemove: () => void }) {
  const details = [line.variantLabel, ...line.selections.map((selection) => `${selection.groupLabel}: ${selection.display}`)].filter(Boolean);
  return (
    <li className={cn("flex gap-3 py-4 transition-opacity duration-200", busy && "opacity-60")} aria-busy={busy || undefined}>
      <div className="relative size-14 shrink-0 overflow-hidden rounded-lg border border-hair-10 bg-noir-sunken 2xs:size-[4.5rem]">{line.image ? <MediaImg image={line.image} sizes="72px" fill alt="" /> : null}</div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-1">
          <p className="min-w-0 font-display text-[1.0625rem] leading-snug font-medium break-anywhere text-fg">
            {line.slug ? (
              <Link href={`/product/${line.slug}`} className="-my-3 inline-block py-3 transition-colors duration-200 hover:text-gold-bright">
                {line.name}
              </Link>
            ) : (
              line.name
            )}
          </p>
          <button
            type="button"
            onClick={onRemove}
            disabled={busy}
            aria-label={`Remove ${line.name}`}
            className="-mt-2.5 -mr-3 grid size-11 shrink-0 place-items-center rounded-full text-fg-60 transition-colors duration-200 hover:bg-noir-tile hover:text-danger disabled:opacity-50"
          >
            <Trash2 className="size-4" aria-hidden />
          </button>
        </div>
        {details.length ? <p className="mt-0.5 line-clamp-2 text-sm leading-snug break-anywhere text-fg-60">{details.join(" · ")}</p> : null}
        {line.issue ? (
          <p className="mt-2 flex items-start gap-1.5 text-sm text-danger">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span className="min-w-0 break-anywhere">{line.issue.message}</span>
          </p>
        ) : line.priceChangedFrom !== null ? (
          <p className="mt-2 flex items-start gap-1.5 text-sm text-warning">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span className="min-w-0">
              Price changed from {formatMoney(line.priceChangedFrom)} to {formatMoney(line.unitPrice)}.
            </span>
          </p>
        ) : null}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <QuantityStepper value={line.quantity} onChange={onQuantity} min={line.minQty} max={line.maxQty} step={line.qtyStep} disabled={busy} label={`Quantity of ${line.name}`} />
          <span className="price-figures text-fg">{formatMoney(line.lineTotal)}</span>
        </div>
      </div>
    </li>
  );
}

export function CartDrawer() {
  const cart = useCart();
  const [view, setView] = useState<CartView | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [, start] = useTransition();

  // Load when opened, and again whenever the cart changes elsewhere while open.
  useEffect(() => {
    if (!cart.isOpen) return;
    let cancelled = false;
    setLoading(true);
    void getCart().then((result) => {
      if (cancelled) return;
      setLoading(false);
      if (result.ok) setView(result.data);
      else toast.error(result.message);
    });
    return () => {
      cancelled = true;
    };
  }, [cart.isOpen, cart.revision]);

  const apply = (id: string, run: () => Promise<Awaited<ReturnType<typeof getCart>>>) => {
    setBusyId(id);
    start(async () => {
      const result = await run();
      setBusyId(null);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      setView(result.data);
      cart.setCount(result.data.itemCount);
    });
  };

  const empty = view !== null && view.lines.length === 0;
  const coupon = view?.coupon ?? null;

  return (
    <Sheet open={cart.isOpen} onOpenChange={(open) => (open ? cart.openCart() : cart.closeCart())}>
      <SheetContent side="right" className="flex flex-col bg-noir-raised text-fg-80 shadow-overlay">
        <SheetHeader className="border-hair-10">
          <SheetTitle className="text-item-title text-fg">Your cart</SheetTitle>
          <SheetDescription className="sr-only">Items you have added</SheetDescription>
        </SheetHeader>

        {view === null || (loading && view.lines.length === 0) ? (
          <div className="grid flex-1 place-items-center">
            <Spinner label="Loading your cart" className="size-6 text-fg-60" />
          </div>
        ) : empty ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-5 px-4 text-center 2xs:px-6">
            <span className="grid size-16 place-items-center rounded-full border border-hair-10 bg-noir-tile text-fg-80">
              <ShoppingBag className="size-7" strokeWidth={1.5} aria-hidden />
            </span>
            <div>
              <p className="text-item-title text-fg">Your cart is empty</p>
              <p className="mt-2 text-fg-60">Add something from the menu and it will show here.</p>
            </div>
            <PillLink href="/shop" onClick={cart.closeCart}>
              Browse the menu
            </PillLink>
          </div>
        ) : (
          <>
            <ul className="min-h-0 flex-1 divide-y divide-hair-10 overflow-y-auto overscroll-contain px-4 sm:px-6">
              {view.lines.map((line) => (
                <Line
                  key={line.id}
                  line={line}
                  busy={busyId === line.id}
                  onQuantity={(quantity) => apply(line.id, () => updateItem({ itemId: line.id, quantity }))}
                  onRemove={() => apply(line.id, () => removeItem({ itemId: line.id }))}
                />
              ))}
            </ul>
            <SheetFooter className="flex-col gap-3 border-hair-10 bg-noir-raised">
              <div className="flex w-full flex-wrap items-baseline justify-between gap-x-3">
                <span className="text-fg-80">Subtotal</span>
                <span className="price-figures ml-auto text-xl text-fg">{formatMoney(view.totals.subtotal)}</span>
              </div>
              {view.totals.discountTotal > 0 ? (
                <div className="flex w-full flex-wrap items-baseline justify-between gap-x-3 text-[0.9375rem]">
                  <span className="min-w-0 break-anywhere text-fg-80">Discount{coupon && !coupon.problem ? ` (${coupon.code})` : ""}</span>
                  <span className="price-figures ml-auto text-success">−{formatMoney(view.totals.discountTotal)}</span>
                </div>
              ) : null}
              {coupon?.problem ? (
                <p role="status" className="flex w-full items-start gap-1.5 text-sm text-warning">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span className="min-w-0 break-anywhere">
                    Code {coupon.code}: {coupon.problem}
                  </span>
                </p>
              ) : coupon?.freeDelivery ? (
                <p className="flex w-full items-start gap-1.5 text-sm text-success">
                  <Tag className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span className="min-w-0 break-anywhere">Code {coupon.code}: free delivery applies at checkout.</span>
                </p>
              ) : null}
              <p className="w-full text-sm text-fg-60">Delivery is calculated at checkout.</p>
              {view.hasIssues ? (
                <p className="flex w-full items-start gap-1.5 text-sm text-danger">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span>Some items need attention before you can check out.</span>
                </p>
              ) : null}
              <div className="flex w-full flex-col gap-2 xs:flex-row">
                <PillLink href="/cart" variant="ghost" full="always" onClick={cart.closeCart}>
                  View cart
                </PillLink>
                {view.canCheckout ? (
                  <PillLink href="/checkout" full="always" onClick={cart.closeCart}>
                    Checkout
                  </PillLink>
                ) : null}
              </div>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
