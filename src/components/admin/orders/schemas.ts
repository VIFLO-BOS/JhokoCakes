import { z } from "zod";
import { ORDER_STATUSES } from "@/modules/orders/state";

/**
 * Input schemas for the staff order screens. Plain Zod with no server imports, so the browser
 * forms and the Server Actions in `modules/orders/admin-actions.ts` validate with the same rules.
 */

export const changeStatusSchema = z.object({
  orderId: z.uuid(),
  to: z.enum(ORDER_STATUSES),
  expectedVersion: z.number().int().min(1),
  note: z.string().trim().max(400, "Keep the note under 400 characters.").default(""),
  /** Given by a manager to release an order that still has a balance to pay. */
  balanceOverrideReason: z.string().trim().max(400, "Keep the reason under 400 characters.").default(""),
});
export type ChangeStatusInput = z.input<typeof changeStatusSchema>;

export const cancelOrderSchema = z
  .object({
    orderId: z.uuid(),
    expectedVersion: z.number().int().min(1),
    reason: z.string().trim().min(3, "Say why the order is being cancelled.").max(400, "Keep the reason under 400 characters."),
    restock: z.boolean().default(false),
    refund: z.boolean().default(false),
    /** Required when `refund` is set: refunds need the member of staff to re-enter their password. */
    password: z.string().max(128).default(""),
  })
  .refine((value) => !value.refund || value.password.length > 0, { path: ["password"], message: "Enter your password to refund the payment." });
export type CancelOrderInput = z.input<typeof cancelOrderSchema>;

export const orderNoteSchema = z.object({
  orderId: z.uuid(),
  text: z.string().trim().min(1, "Write the note first.").max(1000, "Keep the note under 1,000 characters."),
  visibleToCustomer: z.boolean().default(false),
});
export type OrderNoteInput = z.input<typeof orderNoteSchema>;
