"use client";

import Link from "next/link";
import { ShoppingBag, Trash2, TriangleAlert } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { getCart, removeItem, updateItem } from "@/modules/cart/actions";
import type { CartLineView, CartView } from "@/modules/cart/types";
import { ArrowLink } from "@/components/brand/arrow-button";
import { MediaImg } from "@/components/brand/media-image";
import { useCart } from "@/components/cart/cart-context";
import { QuantityStepper } from "@/components/forms/quantity-stepper";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";

/**
 * The mini-cart: a side drawer (full-screen on phones) that opens when something is added.
 * It shows what the server priced; quantity changes go to the server and the drawer shows
 * the server's answer.
 */

function Line({ line, busy, onQuantity, onRemove }: { line: CartLineView; busy: boolean; onQuantity: (quantity: number) => void; onRemove: () => void }) {
  const details = [line.variantLabel, ...line.selections.map((selection) => `${selection.groupLabel}: ${selection.display}`)].filter(Boolean);
  return (
    <li className={cn("flex gap-3 py-4", busy && "opacity-60")}>
      <div className="relative size-[4.5rem] shrink-0 overflow-hidden rounded-control bg-blush">
        {line.image ? <MediaImg image={line.image} sizes="72px" fill alt="" /> : null}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="font-semibold leading-snug text-espresso">
            {line.slug ? (
              <Link href={`/product/${line.slug}`} className="hover:underline">
                {line.name}
              </Link>
            ) : (
              line.name
            )}
          </p>
          <button type="button" onClick={onRemove} disabled={busy} aria-label={`Remove ${line.name}`} className="-mr-2 -mt-1.5 grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-ivory-deep hover:text-danger">
            <Trash2 className="size-4" />
          </button>
        </div>
        {details.length ? <p className="mt-0.5 line-clamp-2 text-sm leading-snug text-muted">{details.join(" · ")}</p> : null}
        {line.issue ? (
          <p className="mt-2 flex items-start gap-1.5 text-sm text-danger">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>{line.issue.message}</span>
          </p>
        ) : null}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <QuantityStepper value={line.quantity} onChange={onQuantity} min={line.minQty} max={line.maxQty} step={line.qtyStep} size="sm" disabled={busy} label={`Quantity of ${line.name}`} />
          <span className="price-figures text-espresso">{formatMoney(line.lineTotal)}</span>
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

  return (
    <Sheet open={cart.isOpen} onOpenChange={(open) => (open ? cart.openCart() : cart.closeCart())}>
      <SheetContent side="right" className="flex flex-col">
        <SheetHeader>
          <SheetTitle>Your cart</SheetTitle>
          <SheetDescription className="sr-only">Items you have added</SheetDescription>
        </SheetHeader>

        {view === null || (loading && view.lines.length === 0) ? (
          <div className="grid flex-1 place-items-center">
            <Spinner label="Loading your cart" className="size-6 text-cocoa" />
          </div>
        ) : empty ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
            <span className="grid size-16 place-items-center rounded-full bg-blush text-espresso">
              <ShoppingBag className="size-7" strokeWidth={1.5} aria-hidden />
            </span>
            <div>
              <p className="text-h3 text-espresso">Your cart is empty</p>
              <p className="mt-1.5 text-cocoa">Find something to celebrate with.</p>
            </div>
            <ArrowLink href="/shop" onClick={cart.closeCart}>
              Browse the menu
            </ArrowLink>
          </div>
        ) : (
          <>
            <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto overscroll-contain px-4 sm:px-6">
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
            <SheetFooter className="flex-col gap-3 border-t border-line bg-white">
              <div className="flex w-full items-baseline justify-between gap-3">
                <span className="text-cocoa">Subtotal</span>
                <span className="price-figures text-xl text-espresso">{formatMoney(view.totals.subtotal)}</span>
              </div>
              {view.totals.discountTotal > 0 ? (
                <div className="flex w-full items-baseline justify-between gap-3 text-sm">
                  <span className="text-cocoa">Discount{view.coupon ? ` (${view.coupon.code})` : ""}</span>
                  <span className="price-figures text-success">−{formatMoney(view.totals.discountTotal)}</span>
                </div>
              ) : null}
              <p className="w-full text-sm text-muted">Delivery is calculated at checkout.</p>
              {view.hasIssues ? <p className="w-full text-sm text-danger">Some items need attention before you can check out.</p> : null}
              <div className="flex w-full flex-col gap-2 xs:flex-row">
                <Button asChild variant="secondary" fullWidth>
                  <Link href="/cart" onClick={cart.closeCart}>
                    View cart
                  </Link>
                </Button>
                {view.canCheckout ? (
                  <ArrowLink href="/checkout" onClick={cart.closeCart} fullWidth>
                    Checkout
                  </ArrowLink>
                ) : null}
              </div>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
