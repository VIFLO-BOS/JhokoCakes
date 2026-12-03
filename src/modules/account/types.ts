import { z } from "zod";

/**
 * Input shapes for the customer-facing order and account forms. No server imports: the same
 * schema validates in the browser and again inside the Server Action.
 */

/** "Track an order" for someone who is not signed in: the number plus the contact detail used at checkout. */
export const orderLookupSchema = z.object({
  orderNumber: z.string().trim().min(6, "Enter your order number, for example JC-261201-48271").max(30, "That order number is too long"),
  contact: z.string().trim().min(5, "Enter the email address or phone number used for the order").max(120),
});
export type OrderLookupInput = z.infer<typeof orderLookupSchema>;

/** Starting (or retrying) payment for an order opened by its owner or through its private link. */
export const beginPaymentSchema = z.object({
  orderId: z.uuid(),
  token: z.string().max(100).nullable().default(null),
});

export const DELETE_CONFIRMATION = "DELETE";

export const deleteAccountSchema = z.object({
  confirmation: z.literal(DELETE_CONFIRMATION, `Type ${DELETE_CONFIRMATION} to confirm`),
});

export const signInDestinationSchema = z.object({
  next: z.string().max(500).nullable().default(null),
});

/** Order states in which an account cannot be deleted: something is still owed or on its way. */
export const OPEN_ORDER_STATUSES = ["PENDING_PAYMENT", "CONFIRMED", "IN_PRODUCTION", "READY_FOR_PICKUP", "OUT_FOR_DELIVERY"] as const;
