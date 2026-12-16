import "server-only";
import { prisma, type Tx } from "@/server/db/prisma";
import type { TemplateData, TemplateName } from "@/server/email/templates";
import type { NotificationType } from "@/modules/customers/types";

/**
 * Writing to the outbox (ARCHITECTURE §8.3).
 *
 * An event describes one side effect that must happen after a change is committed: an email,
 * a stock adjustment, a call to the payment provider. Events are inserted in the SAME
 * PostgreSQL transaction as the change, so an event exists exactly when its cause does.
 *
 * One event = one side effect, so each can be retried independently.
 * This file imports no business modules; the dispatcher (dispatch.ts) is the only place that does.
 */

export type OutboxPayloads = {
  /** Send any template to one address. The data is fixed at enqueue time. */
  "email.send": { template: TemplateName; to: string; data: unknown; relatedType?: string; relatedId?: string };
  /** Send an order email to the customer; the order is read fresh when the email is built. */
  "order.email": { orderId: string; template: "order-confirmed" | "order-status" | "order-cancelled" | "order-expired" | "balance-due"; extra?: Record<string, unknown> };
  /** Reminder for an order still awaiting payment. Does nothing if it has since been paid or closed. */
  "order.payment_reminder": { orderId: string };
  /** Send a template to the staff alert recipients. */
  "staff.email": { template: TemplateName; data: unknown; setting?: "newOrder" | "newInquiry" | "paymentNeedsReview" | "lowStockDigest"; relatedType?: string; relatedId?: string };
  /** Staff alert about a new paid order; the order is read fresh. */
  "staff.new_order": { orderId: string };
  "notify.user": { userId: string; type: NotificationType; title: string; body: string; href: string | null };
  "stock.commit": { checkoutKey: string };
  "stock.release": { checkoutKey: string };
  "stock.restock": { checkoutKey: string };
  "cart.clear": { cartId: string };
  "stats.sale_recorded": { orderId: string };
  "refund.process": { refundId: string };
  "review.request": { orderId: string };
};

export type OutboxType = keyof OutboxPayloads;

export type OutboxEventInput<T extends OutboxType = OutboxType> = {
  type: T;
  payload: OutboxPayloads[T];
  aggregateType: string;
  aggregateId: string;
  /** Unique per intended side effect. Enqueueing the same key twice keeps only the first. */
  dedupeKey: string;
  /** Do not attempt before this time. */
  notBefore?: Date;
};

/** Adds events inside a transaction. Duplicates (same dedupeKey) are ignored. */
export async function enqueue(tx: Tx, events: OutboxEventInput[]): Promise<void> {
  if (events.length === 0) return;
  await tx.outboxEvent.createMany({
    data: events.map((event) => ({
      type: event.type,
      aggregateType: event.aggregateType,
      aggregateId: event.aggregateId,
      payload: JSON.parse(JSON.stringify(event.payload)) as object,
      dedupeKey: event.dedupeKey,
      nextAttemptAt: event.notBefore ?? new Date(),
    })),
    skipDuplicates: true,
  });
}

/** Adds events outside a transaction, for side effects whose cause is not in PostgreSQL (e.g. a MongoDB inquiry). */
export async function enqueueNow(events: OutboxEventInput[]): Promise<void> {
  await prisma.$transaction((tx) => enqueue(tx, events));
}

/** Typed helper so call sites read well and payloads are checked. */
export function outboxEvent<T extends OutboxType>(type: T, payload: OutboxPayloads[T], meta: { aggregateType: string; aggregateId: string; dedupeKey: string; notBefore?: Date }): OutboxEventInput<T> {
  return { type, payload, ...meta };
}

/** Helper for the common case of emailing a fixed template. */
export function emailEvent<K extends TemplateName>(template: K, to: string, data: TemplateData[K], meta: { aggregateType: string; aggregateId: string; dedupeKey: string }): OutboxEventInput<"email.send"> {
  return outboxEvent("email.send", { template, to, data, relatedType: meta.aggregateType, relatedId: meta.aggregateId }, meta);
}

/**
 * The aggregate decides which drain sends the event right away (callers drain by order, inquiry
 * and so on). `related` is what the email log links to, when that is not the aggregate itself.
 */
export function staffEmailEvent<K extends TemplateName>(
  template: K,
  data: TemplateData[K],
  meta: { aggregateType: string; aggregateId: string; dedupeKey: string; setting?: OutboxPayloads["staff.email"]["setting"]; related?: { type: string; id: string } },
): OutboxEventInput<"staff.email"> {
  const { setting, related, ...rest } = meta;
  return outboxEvent("staff.email", { template, data, setting, relatedType: related?.type ?? meta.aggregateType, relatedId: related?.id ?? meta.aggregateId }, rest);
}
