"use server";

import { z } from "zod";
import { action } from "@/server/action";
import { RATE_LIMITS } from "@/server/rate-limit";
import { acknowledgePriceChanges, addToCart, applyCoupon, getCartView, removeCartItem, removeCoupon, updateCartItem } from "@/modules/cart";
import { addToCartSchema, updateCartItemSchema } from "@/modules/cart/types";

/**
 * Cart actions. Open to guests. Each returns the freshly priced cart, so the UI always
 * shows what the server computed and never its own arithmetic.
 */

export const getCart = action({ name: "cart.get", access: "public" }, async () => getCartView());

export const addItem = action({ name: "cart.add", access: "public", input: addToCartSchema, rateLimit: RATE_LIMITS.cartWrite }, async ({ input }) => addToCart(input));

export const updateItem = action({ name: "cart.update", access: "public", input: updateCartItemSchema, rateLimit: RATE_LIMITS.cartWrite }, async ({ input }) => updateCartItem(input));

export const removeItem = action({ name: "cart.remove", access: "public", input: z.object({ itemId: z.string().min(1).max(40) }), rateLimit: RATE_LIMITS.cartWrite }, async ({ input }) =>
  removeCartItem(input.itemId),
);

export const applyCouponCode = action({ name: "cart.coupon", access: "public", input: z.object({ code: z.string().trim().min(1, "Enter a promo code").max(30) }), rateLimit: RATE_LIMITS.couponCheck }, async ({ input }) =>
  applyCoupon(input.code),
);

export const removeCouponCode = action({ name: "cart.coupon_remove", access: "public", rateLimit: RATE_LIMITS.cartWrite }, async () => removeCoupon());

export const acknowledgePrices = action({ name: "cart.acknowledge_prices", access: "public", rateLimit: RATE_LIMITS.cartWrite }, async () => acknowledgePriceChanges());
