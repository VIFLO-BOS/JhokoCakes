import "server-only";
import type { OutboxEvent } from "@prisma/client";
import { after } from "next/server";
import { prisma } from "@/server/db/prisma";
import { env } from "@/server/env";
import { logger } from "@/server/logger";
import { sendTemplate } from "@/server/email/send";
import type { TemplateData, TemplateName } from "@/server/email/templates";
import type { OutboxPayloads, OutboxType } from "@/server/outbox/enqueue";
import { clearCartById } from "@/modules/cart";
import { recordSales } from "@/modules/catalog";
import { notifyUser } from "@/modules/customers";
import { commitHold, releaseHold, restockCommittedHold } from "@/modules/inventory/stock-holds";
import { buildEmailOrder, customerMessage, expiryLabel, label, type OrderStatusValue } from "@/modules/orders";
import { processRefund } from "@/modules/payments";
import { getSettings } from "@/modules/settings";

/**
 * Delivering outbox events (ARCHITECTURE §8.3, §8.4).
 *
 * Each handler performs one side effect and is safe to run twice: MongoDB updates are guarded
 * by state, notifications carry a source key, provider calls carry our reference. Emails are
 * at-least-once: a crash between sending and marking the event done can produce a duplicate,
 * which is the right way round for a receipt.
 */

const MAX_ATTEMPTS = 8;
const STALE_LOCK_MS = 5 * 60 * 1000;

function backoffMs(attempts: number): number {
  // 30s, 2m, 8m, 32m, then capped at 2h.
  return Math.min(2 * 60 * 60 * 1000, 30_000 * 4 ** Math.max(0, attempts - 1));
}

async function staffRecipients(): Promise<string[]> {
  const [notifications, business] = await Promise.all([getSettings("notifications"), getSettings("business")]);
  const list = notifications.staffRecipients.length ? notifications.staffRecipients : [env.STAFF_ALERT_EMAIL, business.isPlaceholder ? "" : business.email].filter((value): value is string => Boolean(value));
  return [...new Set(list)];
}

type Handlers = { [K in OutboxType]: (payload: OutboxPayloads[K], event: OutboxEvent) => Promise<void> };

const handlers: Handlers = {
  "email.send": async (payload) => {
    await sendTemplate(payload.template, payload.to, payload.data as TemplateData[TemplateName], { relatedType: payload.relatedType, relatedId: payload.relatedId });
  },

  "order.email": async (payload) => {
    const built = await buildEmailOrder(payload.orderId);
    if (!built) return;
    const related = { relatedType: "order", relatedId: payload.orderId };
    const extra = payload.extra ?? {};
    switch (payload.template) {
      case "order-confirmed":
        await sendTemplate("order-confirmed", built.to, { order: built.email, depositOnly: Boolean(extra.depositOnly) }, related);
        return;
      case "order-status": {
        const status = (typeof extra.status === "string" ? extra.status : built.status) as OrderStatusValue;
        const heading = typeof extra.heading === "string" ? extra.heading : label(status);
        const message = typeof extra.message === "string" ? extra.message : customerMessage(status, built.method);
        await sendTemplate("order-status", built.to, { order: built.email, statusLabel: heading, message }, related);
        return;
      }
      case "order-cancelled":
        await sendTemplate("order-cancelled", built.to, { order: built.email, reason: String(extra.reason ?? ""), refundNote: String(extra.refundNote ?? "") }, related);
        return;
      case "order-expired":
        await sendTemplate("order-expired", built.to, { order: built.email }, related);
        return;
      case "balance-due":
        await sendTemplate("balance-due", built.to, { order: built.email, balance: built.email.total - built.email.amountPaid }, related);
        return;
    }
  },

  "order.payment_reminder": async (payload) => {
    const order = await prisma.order.findUnique({ where: { id: payload.orderId }, select: { status: true, amountPaid: true, expiresAt: true } });
    // Paid, cancelled or expired in the meantime: nothing to remind about.
    if (!order || order.status !== "PENDING_PAYMENT" || order.amountPaid > 0 || !order.expiresAt || order.expiresAt <= new Date()) return;
    const built = await buildEmailOrder(payload.orderId);
    if (!built) return;
    await sendTemplate("order-payment-reminder", built.to, { order: built.email, expiresAt: expiryLabel(order.expiresAt) }, { relatedType: "order", relatedId: payload.orderId });
  },

  "staff.email": async (payload) => {
    if (payload.setting) {
      const settings = await getSettings("notifications");
      if (!settings[payload.setting]) return;
    }
    const recipients = await staffRecipients();
    if (recipients.length === 0) {
      logger.warn("outbox.no_staff_recipients", { template: payload.template });
      return;
    }
    for (const to of recipients) {
      await sendTemplate(payload.template, to, payload.data as TemplateData[TemplateName], { relatedType: payload.relatedType, relatedId: payload.relatedId });
    }
  },

  "staff.new_order": async (payload) => {
    const settings = await getSettings("notifications");
    if (!settings.newOrder) return;
    const recipients = await staffRecipients();
    if (recipients.length === 0) {
      logger.warn("outbox.no_staff_recipients", { template: "staff-new-order" });
      return;
    }
    const built = await buildEmailOrder(payload.orderId);
    if (!built) return;
    for (const to of recipients) {
      await sendTemplate("staff-new-order", to, { order: built.email, adminUrl: `${env.NEXT_PUBLIC_SITE_URL}/admin/orders/${payload.orderId}` }, { relatedType: "order", relatedId: payload.orderId });
    }
  },

  "notify.user": async (payload, event) => {
    await notifyUser({ ...payload, sourceKey: event.dedupeKey });
  },

  "stock.commit": async (payload) => commitHold(payload.checkoutKey),
  "stock.release": async (payload) => releaseHold(payload.checkoutKey),
  "stock.restock": async (payload) => {
    await restockCommittedHold(payload.checkoutKey);
  },
  "cart.clear": async (payload) => clearCartById(payload.cartId),

  "stats.sale_recorded": async (payload) => {
    const items = await prisma.orderItem.findMany({ where: { orderId: payload.orderId, productRef: { not: null } }, select: { productRef: true, quantity: true } });
    await recordSales(items.map((item) => ({ productId: item.productRef!, quantity: item.quantity })));
  },

  "refund.process": async (payload) => processRefund(payload.refundId),

  "review.request": async (payload) => {
    const order = await prisma.order.findUnique({
      where: { id: payload.orderId },
      select: { status: true, userId: true, orderNumber: true, customerName: true, customerEmail: true, items: { where: { productRef: { not: null } }, select: { name: true } } },
    });
    if (!order || order.status !== "COMPLETED" || !order.userId || order.items.length === 0) return;
    await sendTemplate(
      "review-request",
      order.customerEmail,
      { name: order.customerName, orderNumber: order.orderNumber, items: [...new Set(order.items.map((item) => item.name))], url: `${env.NEXT_PUBLIC_SITE_URL}/account/orders/${payload.orderId}#reviews` },
      { relatedType: "order", relatedId: payload.orderId },
    );
  },
};

export type DrainResult = { claimed: number; done: number; retried: number; failed: number };

/**
 * Claims due events and runs their handlers. Rows are claimed with FOR UPDATE SKIP LOCKED, so
 * two drains running at once never process the same event. Events stuck in PROCESSING (a
 * crashed instance) are reclaimed after five minutes.
 */
export async function drainOutbox(options: { aggregateId?: string; limit?: number } = {}): Promise<DrainResult> {
  const limit = Math.min(100, Math.max(1, options.limit ?? 25));
  const staleBefore = new Date(Date.now() - STALE_LOCK_MS);
  const aggregateId = options.aggregateId ?? null;

  const claimed = await prisma.$queryRaw<OutboxEvent[]>`
    UPDATE "outbox_events" SET "status" = 'PROCESSING', "lockedAt" = now(), "attempts" = "attempts" + 1
    WHERE "id" IN (
      SELECT "id" FROM "outbox_events"
      WHERE (("status" = 'PENDING' AND "nextAttemptAt" <= now()) OR ("status" = 'PROCESSING' AND "lockedAt" < ${staleBefore}))
        AND (${aggregateId}::text IS NULL OR "aggregateId" = ${aggregateId})
      ORDER BY "createdAt" ASC
      LIMIT ${limit}
      FOR UPDATE SKIP LOCKED
    )
    RETURNING *`;

  // RETURNING gives rows in storage order, not the subquery's ORDER BY, so put them back in
  // creation order (ids are UUIDv7 and break ties). Otherwise a "quotation updated" email can
  // go out before the original "your quotation" email claimed in the same batch.
  claimed.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  const result: DrainResult = { claimed: claimed.length, done: 0, retried: 0, failed: 0 };
  for (const event of claimed) {
    const handler = handlers[event.type as OutboxType] as ((payload: unknown, event: OutboxEvent) => Promise<void>) | undefined;
    try {
      if (!handler) throw new Error(`No handler for outbox event type "${event.type}"`);
      await handler(event.payload, event);
      await prisma.outboxEvent.update({ where: { id: event.id }, data: { status: "DONE", processedAt: new Date(), lockedAt: null, lastError: null } });
      result.done += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message.slice(0, 500) : String(error).slice(0, 500);
      const exhausted = event.attempts >= MAX_ATTEMPTS;
      await prisma.outboxEvent.update({
        where: { id: event.id },
        data: { status: exhausted ? "FAILED" : "PENDING", lockedAt: null, lastError: message, nextAttemptAt: new Date(Date.now() + backoffMs(event.attempts)) },
      });
      if (exhausted) result.failed += 1;
      else result.retried += 1;
      logger.error("outbox.handler_failed", { type: event.type, eventId: event.id, attempts: event.attempts, exhausted, error });
    }
  }
  return result;
}

/**
 * Drains an aggregate's due events, then drains again while a round found work: handlers queue
 * follow-ups for the same aggregate that are due at once (a refund that fails alerts staff, one
 * that goes through emails the customer). An event that fails waits out its backoff, so a later
 * round cannot repeat it. The rounds are capped so a burst cannot keep the request's work open.
 */
export async function drainAggregate(aggregateId?: string, rounds = 3): Promise<DrainResult> {
  const total: DrainResult = { claimed: 0, done: 0, retried: 0, failed: 0 };
  for (let round = 0; round < rounds; round += 1) {
    const result = await drainOutbox({ aggregateId, limit: 25 });
    total.claimed += result.claimed;
    total.done += result.done;
    total.retried += result.retried;
    total.failed += result.failed;
    if (result.claimed === 0) break;
  }
  return total;
}

/**
 * Processes an aggregate's events right after the response is sent, so a customer's confirmation
 * email leaves within moments of paying. The scheduled sweep catches anything this misses.
 */
export function drainAfterResponse(aggregateId?: string): void {
  try {
    after(async () => {
      try {
        await drainAggregate(aggregateId);
      } catch (error) {
        logger.error("outbox.drain_after_response_failed", { aggregateId, error });
      }
    });
  } catch {
    // Outside a request (scripts, tests) there is no response to wait for; callers drain explicitly.
  }
}

/** Puts a failed event back in the queue. Used by staff from the system alerts panel. */
export async function retryOutboxEvent(eventId: string): Promise<void> {
  await prisma.outboxEvent.updateMany({ where: { id: eventId, status: "FAILED" }, data: { status: "PENDING", attempts: 0, nextAttemptAt: new Date(), lastError: null } });
}

export async function outboxHealth(): Promise<{ pending: number; failed: number; oldestPendingAt: Date | null }> {
  const [pending, failed, oldest] = await Promise.all([
    prisma.outboxEvent.count({ where: { status: { in: ["PENDING", "PROCESSING"] }, nextAttemptAt: { lte: new Date() } } }),
    prisma.outboxEvent.count({ where: { status: "FAILED" } }),
    prisma.outboxEvent.findFirst({ where: { status: "PENDING", nextAttemptAt: { lte: new Date() } }, orderBy: { createdAt: "asc" }, select: { createdAt: true } }),
  ]);
  return { pending, failed, oldestPendingAt: oldest?.createdAt ?? null };
}
