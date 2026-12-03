"use server";

import { action } from "@/server/action";
import { RATE_LIMITS } from "@/server/rate-limit";
import { getCheckoutOptions, placeOrder } from "@/modules/checkout";
import { checkoutInputSchema, scheduleQuerySchema } from "@/modules/checkout/types";

/**
 * Checkout actions. Open to guests. Neither accepts an amount: the fee, the dates, the time
 * windows and every total are computed on the server from the visitor's own cart.
 */

/** The fee, dates, time windows and totals for one fulfilment choice. Called as the form changes. */
export const loadCheckoutOptions = action({ name: "checkout.options", access: "public", input: scheduleQuerySchema, rateLimit: RATE_LIMITS.cartWrite }, async ({ input }) =>
  getCheckoutOptions(input),
);

/** Places the order. Returns where to send the customer next: the payment page, or the confirmation. */
export const submitOrder = action({ name: "checkout.submit", access: "public", input: checkoutInputSchema, rateLimit: RATE_LIMITS.checkout }, async ({ input }) => placeOrder(input));
