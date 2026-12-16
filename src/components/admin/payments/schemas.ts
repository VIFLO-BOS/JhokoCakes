import { z } from "zod";

/**
 * Input schemas for the staff payment screens, shared by the browser forms and the Server Actions
 * in `modules/payments/admin-actions.ts`. Amounts are integer kobo.
 */

export const MANUAL_PAYMENT_METHODS = ["cash", "bank_transfer", "pos", "other"] as const;
export const MANUAL_METHOD_LABELS: Record<(typeof MANUAL_PAYMENT_METHODS)[number], string> = {
  cash: "Cash",
  bank_transfer: "Bank transfer",
  pos: "POS (card terminal)",
  other: "Other",
};

const amount = z
  .number({ error: "Enter an amount." })
  .int("Enter the amount in naira and kobo.")
  .positive("Enter an amount above ₦0.")
  .max(2_000_000_000, "That amount is too large.");

export const manualPaymentSchema = z.object({
  orderId: z.uuid(),
  amount,
  method: z.enum(MANUAL_PAYMENT_METHODS, { error: "Choose how the money was received." }),
  note: z.string().trim().min(3, "Say how and when the money was received.").max(400, "Keep the note under 400 characters."),
});
export type ManualPaymentInput = z.input<typeof manualPaymentSchema>;

export const refundSchema = z.object({
  paymentId: z.uuid(),
  amount,
  reason: z.string().trim().min(3, "Say why the money is going back.").max(400, "Keep the reason under 400 characters."),
  password: z.string().min(1, "Enter your password.").max(128),
  /** Made once when the refund dialog opens, so a double submission cannot refund twice. */
  idempotencyKey: z.uuid(),
});
export type RefundInput = z.input<typeof refundSchema>;

export const acceptReviewSchema = z.object({ paymentId: z.uuid() });

export const resolveItemSchema = z.object({
  itemId: z.uuid(),
  note: z.string().trim().min(3, "Say how this difference was resolved.").max(400, "Keep the note under 400 characters."),
});
export type ResolveItemInput = z.input<typeof resolveItemSchema>;

export const runReconciliationSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date."),
});

/** Longest period one reconciliation run may cover, in Lagos calendar days. */
export const MAX_RECONCILIATION_DAYS = 31;

const dateKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date.");

/** A reconciliation over several Lagos days, first and last inclusive. The server also refuses future dates. */
export const reconciliationRangeSchema = z
  .object({ from: dateKey, to: dateKey })
  .refine((value) => value.from <= value.to, { message: "The last day must be on or after the first.", path: ["to"] })
  .refine((value) => (Date.parse(`${value.to}T00:00:00Z`) - Date.parse(`${value.from}T00:00:00Z`)) / 86_400_000 < MAX_RECONCILIATION_DAYS, {
    message: `Choose at most ${MAX_RECONCILIATION_DAYS} days.`,
    path: ["to"],
  });
export type ReconciliationRangeInput = z.input<typeof reconciliationRangeSchema>;
