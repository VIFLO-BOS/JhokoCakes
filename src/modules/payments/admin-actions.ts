"use server";

import { formatDateKey, addDays, instantOf, isDateKey } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { errors } from "@/lib/result";
import { action } from "@/server/action";
import { audit } from "@/server/audit";
import type { SessionUser } from "@/server/auth/session";
import { drainAfterResponse } from "@/server/outbox/dispatch";
import { RATE_LIMITS } from "@/server/rate-limit";
import type { Actor } from "@/modules/orders";
import { acceptReviewedPayment, recordManualPayment, requestRefund, resolveReconciliationItem, runReconciliation } from "@/modules/payments";
import { requireOwnPassword } from "@/modules/team/password";
import { acceptReviewSchema, manualPaymentSchema, refundSchema, resolveItemSchema, runReconciliationSchema } from "@/components/admin/payments/schemas";

/** Staff actions on payments (ARCHITECTURE §10.6 to 10.10). Each is permission-checked and audited. */

function staffActor(user: SessionUser): Actor {
  return { type: "STAFF", id: user.id, name: user.name };
}

/** Records money staff received directly. The amount can never exceed what the order still owes. */
export const recordManualPaymentAction = action(
  { name: "payments.recordManual", access: "payment:record_manual", input: manualPaymentSchema, rateLimit: RATE_LIMITS.staffWrite },
  async ({ input, user, ip }) => {
    const result = await recordManualPayment({ orderId: input.orderId, amount: input.amount, method: input.method, note: input.note }, staffActor(user));
    await audit({
      actor: user,
      action: "payment.record_manual",
      entityType: "payment",
      entityId: result.paymentId,
      summary: `Recorded a manual payment of ${formatMoney(input.amount)} (${input.method.replace("_", " ")}).`,
      changes: { orderId: input.orderId, amount: input.amount, method: input.method, note: input.note, orderConfirmed: result.orderConfirmed },
      ip,
    });
    drainAfterResponse(input.orderId);
    return result;
  },
);

/** Sends money back. The member of staff re-enters their password first; the idempotency key makes a double submission harmless. */
export const refundPaymentAction = action(
  { name: "payments.refund", access: "refund:create", input: refundSchema, rateLimit: RATE_LIMITS.refund },
  async ({ input, user, ip }) => {
    await requireOwnPassword(user.id, input.password);
    const result = await requestRefund({ paymentId: input.paymentId, amount: input.amount, reason: input.reason, idempotencyKey: input.idempotencyKey }, staffActor(user));
    await audit({
      actor: user,
      action: "refund.create",
      entityType: "payment",
      entityId: input.paymentId,
      summary: `Refund of ${formatMoney(input.amount)} started: ${input.reason}`,
      changes: { amount: input.amount, reason: input.reason, refundId: result.refundId, status: result.status },
      ip,
    });
    drainAfterResponse(result.orderId);
    return result;
  },
);

/** Accepts an underpaid (held) payment as a part-payment, crediting it to the order. */
export const acceptReviewedPaymentAction = action(
  { name: "payments.acceptReviewed", access: "payment:record_manual", input: acceptReviewSchema, rateLimit: RATE_LIMITS.staffWrite },
  async ({ input, user, ip }) => {
    const result = await acceptReviewedPayment(input.paymentId, staffActor(user));
    await audit({
      actor: user,
      action: "payment.accept_reviewed",
      entityType: "payment",
      entityId: input.paymentId,
      summary: "Accepted a payment held for review as a part-payment.",
      changes: { orderId: result.orderId, orderConfirmed: result.orderConfirmed },
      ip,
    });
    drainAfterResponse(result.orderId);
    return result;
  },
);

/** Closes a reconciliation difference with a note saying how it was settled. */
export const resolveReconciliationItemAction = action(
  { name: "payments.resolveReconciliation", access: "reconciliation:resolve", input: resolveItemSchema, rateLimit: RATE_LIMITS.staffWrite },
  async ({ input, user, ip }) => {
    await resolveReconciliationItem(input.itemId, input.note, staffActor(user));
    await audit({ actor: user, action: "reconciliation.resolve", entityType: "reconciliation_item", entityId: input.itemId, summary: `Resolved a reconciliation difference: ${input.note}`, changes: { note: input.note }, ip });
  },
);

/** Compares one Lagos day of provider transactions with ours. */
export const runReconciliationAction = action(
  { name: "payments.runReconciliation", access: "reconciliation:resolve", input: runReconciliationSchema, rateLimit: RATE_LIMITS.staffWrite },
  async ({ input, user, ip }) => {
    if (!isDateKey(input.date)) throw errors.invalid("Choose a valid date.", { date: ["Choose a valid date."] });
    const result = await runReconciliation(instantOf(input.date, 0), instantOf(addDays(input.date, 1), 0));
    await audit({
      actor: user,
      action: "reconciliation.run",
      entityType: "reconciliation_run",
      entityId: result.runId,
      summary: `Ran reconciliation for ${formatDateKey(input.date, "medium")}: ${result.ok ? `${result.issues} new difference${result.issues === 1 ? "" : "s"}` : "the run failed"}.`,
      changes: { date: input.date, ok: result.ok, issues: result.issues },
      ip,
    });
    return result;
  },
);
