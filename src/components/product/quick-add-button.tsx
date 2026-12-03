"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { addItem } from "@/modules/cart/actions";
import { ArrowButton } from "@/components/brand/arrow-button";
import { useCart } from "@/components/cart/cart-context";

/**
 * "Order now" on a product card: adds the product's only configuration to the cart and opens
 * the cart drawer. Only rendered for products with one variant and no required choices.
 */
export function QuickAddButton({ productId, variantId, name, fullWidth, className }: { productId: string; variantId: string; name: string; fullWidth?: boolean; className?: string }) {
  const cart = useCart();
  const [pending, start] = useTransition();

  const add = () =>
    start(async () => {
      const result = await addItem({ productId, variantId, selections: [], quantity: 1, note: "" });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      cart.setCount(result.data.itemCount);
      cart.openCart();
    });

  return (
    <ArrowButton onClick={add} disabled={pending} aria-busy={pending} aria-label={`Order ${name} now`} fullWidth={fullWidth} className={className}>
      {pending ? "Adding…" : "Order now"}
    </ArrowButton>
  );
}
