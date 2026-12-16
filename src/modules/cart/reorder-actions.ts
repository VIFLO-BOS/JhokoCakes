"use server";

import { z } from "zod";
import { errors } from "@/lib/result";
import { action } from "@/server/action";
import { RATE_LIMITS } from "@/server/rate-limit";
import { reorderFromOrder } from "@/modules/cart/reorder";

/**
 * "Order again" from the account's order page. Only the order id is sent; the order is read for
 * the signed-in account, and every line is validated and priced by the cart as it is added.
 */
export const reorderOrder = action({ name: "cart.reorder", access: "user", input: z.object({ orderId: z.uuid() }), rateLimit: RATE_LIMITS.cartWrite }, async ({ input, user }) => {
  const outcome = await reorderFromOrder(user.id, input.orderId);
  if (!outcome) throw errors.notFound("That order");
  return outcome;
});
