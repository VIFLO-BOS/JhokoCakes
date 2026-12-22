"use client";

import { Heart, Loader2, ShoppingBag } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { cn } from "@/lib/utils";
import { addItem } from "@/modules/cart/actions";
import { toggleWishlistItem } from "@/modules/customers/actions";
import { useCart } from "@/components/cart/cart-context";
import { cartCircle } from "@/components/product/card-styles";
import { toast } from "@/components/ui/toaster";

/**
 * The heart on a storefront card. Saving needs an account, so a visitor who is not signed in is
 * offered the sign-in page. Storefront pages are cached for everyone, so the card cannot know in
 * advance whether this customer already saved the product: the heart fills once they press it,
 * and the toast says which way it went.
 */
export function WishlistHeart({ productId, name, className }: { productId: string; name: string; className?: string }) {
  const cart = useCart();
  const router = useRouter();
  const [saved, setSaved] = useState<boolean | null>(null);
  const [pending, start] = useTransition();

  const toggle = () => {
    if (!cart.user) {
      toast(`Sign in to save ${name} to your wishlist.`, {
        action: {
          label: "Sign in",
          onClick: () => router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`),
        },
      });
      return;
    }
    start(async () => {
      const result = await toggleWishlistItem({ productId });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      setSaved(result.data.saved);
      toast.success(result.data.saved ? `Saved ${name} to your wishlist` : `Removed ${name} from your wishlist`);
    });
  };

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={pending}
      aria-pressed={saved ?? undefined}
      aria-label={saved ? `Remove ${name} from your wishlist` : `Save ${name} to your wishlist`}
      className={cn("group/heart grid size-11 place-items-center rounded-full outline-none disabled:cursor-progress", className)}
    >
      {/* A dark disc with a hairline, so the heart reads on any photograph. The focus ring sits on the disc, with a dark gap inside it. */}
      <span
        className={cn(
          "grid size-8 place-items-center rounded-full border bg-noir/80 transition-colors duration-200 group-focus-visible/heart:shadow-[0_0_0_2px_#0a0703] group-focus-visible/heart:outline-2 group-focus-visible/heart:outline-offset-2 group-focus-visible/heart:outline-gold-bright",
          saved ? "border-hair-gold-strong text-gold-bright" : "border-hair-16 text-fg/90 group-hover/heart:border-hair-gold-strong group-hover/heart:text-fg",
        )}
      >
        <Heart aria-hidden className={cn("size-4", saved && "fill-current")} strokeWidth={1.75} />
      </span>
    </button>
  );
}

/** The round gold cart button: adds the product's only configuration and opens the cart. */
export function AddToCartIcon({ productId, variantId, name, className }: { productId: string; variantId: string; name: string; className?: string }) {
  const cart = useCart();
  const [pending, start] = useTransition();

  const add = () =>
    start(async () => {
      const result = await addItem({
        productId,
        variantId,
        selections: [],
        quantity: 1,
        note: "",
      });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      cart.setCount(result.data.itemCount);
      cart.openCart();
    });

  return (
    <button type="button" onClick={add} disabled={pending} aria-busy={pending} aria-label={`Add ${name} to your cart`} className={cn(cartCircle, className)}>
      {pending ? <Loader2 aria-hidden className="size-[1.125rem] animate-spin" /> : <ShoppingBag aria-hidden className="size-[1.125rem]" strokeWidth={1.75} />}
    </button>
  );
}
