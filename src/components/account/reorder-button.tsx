"use client";

import Link from "next/link";
import { CircleCheck, CircleSlash, RotateCcw } from "lucide-react";
import { useState, useTransition } from "react";
import type { ReorderOutcome } from "@/modules/cart/reorder";
import { reorderOrder } from "@/modules/cart/reorder-actions";
import { ACCOUNT_TEXT_LINK } from "@/components/account/account-header";
import { useCart } from "@/components/cart/cart-context";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toaster";

/**
 * "Order again": asks the server to put this order's lines back in the cart with their saved
 * choices. Only the order id is sent; the cart prices everything afresh. The outcome lists what was
 * added and, for anything that could not be, why.
 */
export function ReorderButton({ orderId, className }: { orderId: string; className?: string }) {
  const { setCount } = useCart();
  const [pending, start] = useTransition();
  const [outcome, setOutcome] = useState<ReorderOutcome | null>(null);
  const [open, setOpen] = useState(false);

  const reorder = () =>
    start(async () => {
      const result = await reorderOrder({ orderId });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      setCount(result.data.itemCount);
      setOutcome(result.data);
      setOpen(true);
    });

  const added = outcome?.added ?? [];
  const skipped = outcome?.skipped ?? [];
  const title = added.length === 0 ? "Nothing could be added" : skipped.length === 0 ? "Added to your cart" : "Some items could not be added";
  const description =
    added.length === 0
      ? "None of the items from this order can be bought as they were. The reasons are below."
      : "Prices are today’s prices, worked out again in your cart. Check your cart before you pay.";

  return (
    <>
      <Button variant="secondary" onClick={reorder} loading={pending} className={className}>
        <RotateCcw aria-hidden />
        Order again
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>

          {added.length ? (
            <section aria-label="Added to your cart" className="mt-5 min-w-0">
              <h3 className="font-medium text-fg">Added</h3>
              <ul className="mt-2 grid gap-2">
                {added.map((line, index) => (
                  <li key={`${line.name}-${index}`} className="flex min-w-0 gap-2.5 text-fg-80">
                    <CircleCheck aria-hidden className="mt-1 size-4 shrink-0 text-success" />
                    <span className="min-w-0 break-anywhere">
                      <span className="font-medium text-fg">{line.name}</span> <span className="text-fg-60">× {line.quantity}</span>
                      {line.note ? <span className="block text-sm text-fg-60">{line.note}</span> : null}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {skipped.length ? (
            <section aria-label="Not added" className="mt-5 min-w-0">
              <h3 className="font-medium text-fg">Not added</h3>
              <ul className="mt-2 grid gap-3">
                {skipped.map((line, index) => (
                  <li key={`${line.name}-${index}`} className="flex min-w-0 gap-2.5 text-fg-80">
                    <CircleSlash aria-hidden className="mt-1 size-4 shrink-0 text-danger" />
                    <span className="min-w-0 break-anywhere">
                      <span className="font-medium text-fg">{line.name}</span>
                      <span className="block text-sm text-fg-60">{line.reason}</span>
                      {line.productHref ? (
                        <Link href={line.productHref} className={`mt-0.5 inline-flex min-h-11 items-center text-sm ${ACCOUNT_TEXT_LINK}`}>
                          Open the product
                        </Link>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {added.length ? "Keep browsing" : "Close"}
            </Button>
            {added.length ? (
              <Button asChild>
                <Link href="/cart">Go to cart</Link>
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
