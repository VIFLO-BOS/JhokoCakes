"use server";

import { AppError } from "@/lib/result";
import { action } from "@/server/action";
import { drainAfterResponse } from "@/server/outbox/dispatch";
import { RATE_LIMITS } from "@/server/rate-limit";
import { confirmationPath, findTrackPath, getOrderByAccess } from "@/modules/orders";
import { startPayment } from "@/modules/payments";
import { beginPaymentSchema, orderLookupSchema } from "@/modules/account/types";

/**
 * Customer-facing order actions. Open to guests: access to an order is proven by owning it or by
 * holding its private token, checked again here on every call.
 */

/** The one message for every failed lookup, so order numbers cannot be probed. */
const LOOKUP_FAILED = "We could not find an order with those details. Check the order number, and use the email address or phone number you gave at checkout.";

export type BeginPaymentResult = { kind: "redirect"; url: string } | { kind: "nothing_due"; path: string };

/** Opens the payment page for whatever the order owes next. The amount always comes from the order. */
export const beginPayment = action({ name: "orders.beginPayment", access: "public", input: beginPaymentSchema, rateLimit: RATE_LIMITS.paymentRetry }, async ({ input, user }): Promise<BeginPaymentResult> => {
  const order = await getOrderByAccess({ orderId: input.orderId }, { userId: user?.id ?? null, token: input.token });
  if (!order) throw new AppError("not_found", "We could not find that order. Please use the link in your order email.");
  const started = await startPayment(order.id);
  drainAfterResponse(order.id);
  if (started.kind === "nothing_due") return { kind: "nothing_due", path: confirmationPath(order) };
  return { kind: "redirect", url: started.url };
});

/** "Track an order" for visitors: order number plus the email or phone used. Returns the private tracking path. */
export const lookupOrder = action({ name: "orders.lookup", access: "public", input: orderLookupSchema, rateLimit: RATE_LIMITS.trackOrder }, async ({ input }) => {
  const path = await findTrackPath(input.orderNumber, input.contact);
  if (!path) throw new AppError("not_found", LOOKUP_FAILED);
  return { path };
});
