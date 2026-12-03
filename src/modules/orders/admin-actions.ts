"use server";

import { formatMoney } from "@/lib/money";
import { errors } from "@/lib/result";
import { action } from "@/server/action";
import { audit } from "@/server/audit";
import { can } from "@/server/auth/permissions";
import type { SessionUser } from "@/server/auth/session";
import { drainAfterResponse } from "@/server/outbox/dispatch";
import { RATE_LIMITS } from "@/server/rate-limit";
import { addOrderNote, cancelOrder, fulfilmentUpdateSchema, label, transitionOrder, updateFulfilment, type Actor } from "@/modules/orders";
import { requestRefund } from "@/modules/payments";
import { requireOwnPassword } from "@/modules/team/password";
import { cancelOrderSchema, changeStatusSchema, orderNoteSchema } from "@/components/admin/orders/schemas";

/** Staff actions on one order (ARCHITECTURE §10.3). Each one is permission-checked, audited and then drains the order's outbox. */

function staffActor(user: SessionUser): Actor {
  return { type: "STAFF", id: user.id, name: user.name };
}

/** Moves an order to its next status. A manager may release an order with a balance outstanding by giving a reason. */
export const changeOrderStatus = action(
  { name: "orders.changeStatus", access: "order:update_status", input: changeStatusSchema, rateLimit: RATE_LIMITS.staffWrite },
  async ({ input, user, ip }) => {
    const order = await transitionOrder({
      orderId: input.orderId,
      to: input.to,
      actor: staffActor(user),
      note: input.note || undefined,
      expectedVersion: input.expectedVersion,
      balanceOverrideReason: input.balanceOverrideReason || undefined,
      canOverrideBalance: can(user, "order:manage"),
    });
    await audit({
      actor: user,
      action: "order.status_change",
      entityType: "order",
      entityId: order.id,
      summary: `Order ${order.orderNumber} moved to ${label(input.to).toLowerCase()}${input.balanceOverrideReason ? " with a balance outstanding" : ""}.`,
      changes: { to: input.to, note: input.note || null, balanceOverrideReason: input.balanceOverrideReason || null },
      ip,
    });
    drainAfterResponse(order.id);
    return { version: order.version, status: order.status };
  },
);

export type CancelOutcome = { version: number; refunds: { amount: number; status: string }[]; refundProblems: string[] };

/**
 * Cancels an order. With `refund`, every successful payment's remaining amount is then sent back,
 * after the member of staff re-enters their password (ARCHITECTURE §10.9).
 */
export const cancelOrderAction = action(
  { name: "orders.cancel", access: "order:manage", input: cancelOrderSchema, rateLimit: RATE_LIMITS.staffWrite },
  async ({ input, user, ip }): Promise<CancelOutcome> => {
    if (input.refund) {
      if (!can(user, "refund:create")) throw errors.forbidden();
      await requireOwnPassword(user.id, input.password);
    }
    const actor = staffActor(user);
    const order = await cancelOrder({ orderId: input.orderId, actor, reason: input.reason, expectedVersion: input.expectedVersion, restock: input.restock });
    await audit({
      actor: user,
      action: "order.cancel",
      entityType: "order",
      entityId: order.id,
      summary: `Order ${order.orderNumber} cancelled: ${input.reason}`,
      changes: { reason: input.reason, restock: input.restock, refundRequested: input.refund },
      ip,
    });

    const refunds: CancelOutcome["refunds"] = [];
    const refundProblems: string[] = [];
    if (input.refund) {
      for (const payment of order.payments) {
        if (payment.status !== "SUCCEEDED") continue;
        const inFlight = order.refunds.filter((refund) => refund.paymentId === payment.id && (refund.status === "REQUESTED" || refund.status === "PENDING")).reduce((total, refund) => total + refund.amount, 0);
        const remaining = payment.amountReceived - payment.amountRefunded - inFlight;
        if (remaining <= 0) continue;
        try {
          const result = await requestRefund({ paymentId: payment.id, amount: remaining, reason: `Order cancelled: ${input.reason}`, idempotencyKey: `cancel:${order.id}:${payment.id}` }, actor);
          refunds.push({ amount: remaining, status: result.status });
          await audit({
            actor: user,
            action: "refund.create",
            entityType: "payment",
            entityId: payment.id,
            summary: `Refund of ${formatMoney(remaining)} on ${payment.reference} for cancelled order ${order.orderNumber}.`,
            changes: { amount: remaining, refundId: result.refundId, status: result.status },
            ip,
          });
        } catch (error) {
          refundProblems.push(`${payment.reference}: ${error instanceof Error ? error.message : "the refund could not be started"}`);
        }
      }
    }
    drainAfterResponse(order.id);
    return { version: order.version, refunds, refundProblems };
  },
);

/** Edits when, where and by whom an order is fulfilled. */
export const updateFulfilmentAction = action(
  { name: "orders.updateFulfilment", access: "order:manage", input: fulfilmentUpdateSchema, rateLimit: RATE_LIMITS.staffWrite },
  async ({ input, user, ip }) => {
    const order = await updateFulfilment(input, staffActor(user));
    await audit({
      actor: user,
      action: "order.update_fulfilment",
      entityType: "order",
      entityId: order.id,
      summary: `Fulfilment details of order ${order.orderNumber} updated.`,
      changes: {
        scheduledDate: input.scheduledDate,
        slotStart: input.slotStart,
        slotEnd: input.slotEnd,
        riderName: input.riderName || null,
        addressChanged: order.fulfilmentMethod === "DELIVERY",
      },
      ip,
    });
    drainAfterResponse(order.id);
    return { version: order.version };
  },
);

/** Adds a note to an order's history: internal, or shown to the customer on their order page. */
export const addOrderNoteAction = action(
  { name: "orders.addNote", access: "order:manage", input: orderNoteSchema, rateLimit: RATE_LIMITS.staffWrite },
  async ({ input, user, ip }) => {
    await addOrderNote(input.orderId, input.text, staffActor(user), input.visibleToCustomer);
    await audit({
      actor: user,
      action: "order.add_note",
      entityType: "order",
      entityId: input.orderId,
      summary: input.visibleToCustomer ? "Added a note the customer can see." : "Added an internal note.",
      changes: { visibleToCustomer: input.visibleToCustomer },
      ip,
    });
    drainAfterResponse(input.orderId);
  },
);
