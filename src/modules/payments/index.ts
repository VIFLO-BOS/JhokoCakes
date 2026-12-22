import "server-only";
import type { Payment, Prisma as PrismaTypes } from "@prisma/client";
import { formatMoney } from "@/lib/money";
import { AppError, errors } from "@/lib/result";
import { prisma, type Tx } from "@/server/db/prisma";
import { env } from "@/server/env";
import { logger } from "@/server/logger";
import { enqueue, outboxEvent, staffEmailEvent, type OutboxEventInput } from "@/server/outbox/enqueue";
import { shortId } from "@/server/request";
import { reholdStock, releaseHold } from "@/modules/inventory/stock-holds";
import { amountDueNow, balanceDue, confirmationEvents, confirmationPath, derivePaymentStatus, isOrderId, type Actor, type PricingSnapshot } from "@/modules/orders";
import { confirmRedemption } from "@/modules/promotions";
import { getSettings } from "@/modules/settings";
import { PaystackProvider } from "@/modules/payments/paystack";
import { ProviderError, type PaymentProvider, type VerifiedTransaction } from "@/modules/payments/provider";

export * from "@/modules/payments/provider";

/**
 * Payments (ARCHITECTURE §10.4 to 10.10).
 *
 * The rule that matters most: money state changes in exactly one place, `applyVerifiedResult`.
 * The webhook, the return page, the retry page, the scheduled re-check and reconciliation all
 * end up there, and it stops as soon as it sees a payment already in a final state.
 */

// ─────────────────────────────── Provider ───────────────────────────────

let provider: PaymentProvider | null | undefined;
let providerOverride: PaymentProvider | null = null;

/** The configured online payment provider, or null when no key is set. */
export function getProvider(): PaymentProvider | null {
  if (providerOverride) return providerOverride;
  if (provider === undefined) provider = env.PAYSTACK_SECRET_KEY ? new PaystackProvider(env.PAYSTACK_SECRET_KEY, env.PAYSTACK_BASE_URL) : null;
  return provider;
}

/** Replaces the provider in automated tests. Refused outside the test environment. */
export function __setProviderForTests(replacement: PaymentProvider | null): void {
  if (env.NODE_ENV !== "test") throw new Error("The payment provider can only be replaced in tests.");
  providerOverride = replacement;
}

export function paymentsConfigured(): boolean {
  return getProvider() !== null;
}

function requireProvider(): PaymentProvider {
  const current = getProvider();
  if (!current) throw new AppError("payment_unavailable", "Online payment is not set up yet. Please contact us to complete your order.");
  return current;
}

// ─────────────────────────────── Starting a payment ───────────────────────────────

export type StartPaymentResult = { kind: "redirect"; url: string; reference: string } | { kind: "nothing_due" };

const REUSE_WINDOW_MS = 15 * 60 * 1000;

/**
 * Creates (or reuses) a payment attempt for whatever the order owes next and returns the
 * provider's payment page. The amount always comes from the order, never from the caller.
 */
export async function startPayment(orderId: string): Promise<StartPaymentResult> {
  if (!isOrderId(orderId)) throw errors.notFound("That order");
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { payments: { orderBy: { createdAt: "desc" } } } });
  if (!order) throw errors.notFound("That order");
  if (order.status === "CANCELLED") throw new AppError("order_closed", "This order has been cancelled.");
  if (order.status === "EXPIRED" || (order.status === "PENDING_PAYMENT" && order.expiresAt && order.expiresAt < new Date())) {
    throw new AppError("order_expired", "This order's payment window has passed. Please place the order again.");
  }
  const due = amountDueNow(order);
  if (due <= 0) return { kind: "nothing_due" };

  const active = getProvider();
  if (!active) throw new AppError("payment_unavailable", "Online payment is not set up yet. Please contact us to complete your order.");
  if (due < active.minimumAmount) {
    throw new AppError("amount_too_small", `The amount due (${formatMoney(due)}) is below the minimum that can be paid online. Please contact us.`);
  }

  // Reuse a recent unfinished attempt for the same amount so a page refresh does not create another.
  const reusable = order.payments.find(
    (payment) => payment.provider === "PAYSTACK" && payment.status === "PENDING" && payment.amount === due && payment.authorizationUrl && Date.now() - payment.createdAt.getTime() < REUSE_WINDOW_MS,
  );
  if (reusable?.authorizationUrl) return { kind: "redirect", url: reusable.authorizationUrl, reference: reusable.reference };

  const attempt = order.payments.filter((payment) => payment.provider === "PAYSTACK").length + 1;
  const purpose = order.status !== "PENDING_PAYMENT" ? "BALANCE" : order.depositRequired !== null && due < balanceDue(order) ? "DEPOSIT" : "FULL";
  const reference = `${order.orderNumber}-P${attempt}-${shortId(6)}`;
  const payment = await prisma.payment.create({
    data: { orderId: order.id, provider: "PAYSTACK", purpose, reference, amount: due, currency: order.currency, attempt, status: "INITIATED" },
  });

  const settings = await getSettings("payments");
  try {
    const result = await active.initialise({
      reference,
      amount: due,
      currency: order.currency,
      email: order.customerEmail,
      callbackUrl: `${env.NEXT_PUBLIC_SITE_URL}${confirmationPath(order)}`,
      channels: settings.channels,
      metadata: { order_number: order.orderNumber, purpose },
    });
    await prisma.payment.update({ where: { id: payment.id }, data: { status: "PENDING", authorizationUrl: result.redirectUrl, accessCode: result.accessCode } });
    return { kind: "redirect", url: result.redirectUrl, reference };
  } catch (error) {
    await prisma.payment.update({ where: { id: payment.id }, data: { status: "FAILED", failureReason: "The payment page could not be opened." } });
    logger.error("payment.initialise_failed", { orderId: order.id, error });
    throw new AppError("payment_unavailable", "We could not reach the payment service. Your order is saved; please try paying again in a moment.");
  }
}

// ─────────────────────────────── Applying a result ───────────────────────────────

export type ApplyOutcome = {
  outcome: "unknown_reference" | "already_final" | "pending" | "failed" | "succeeded" | "needs_review";
  orderId?: string;
  paymentId?: string;
  /** True when this call is what confirmed the order. */
  orderConfirmed?: boolean;
  /** Kobo flagged to go back to the customer (duplicate, overpayment, or an order that can no longer be fulfilled). */
  refundDue?: number;
};

const FINAL_PAYMENT_STATES = ["SUCCEEDED", "NEEDS_REVIEW", "NOT_REQUIRED"];

function channelLabel(channel: string | null): string {
  switch (channel) {
    case "card":
      return "card";
    case "bank_transfer":
    case "bank":
      return "bank transfer";
    case "ussd":
      return "USSD";
    case "cash":
      return "cash";
    case "pos":
      return "POS";
    default:
      return channel ? channel.replace(/_/g, " ") : "online payment";
  }
}

type LockedOrder = NonNullable<Awaited<ReturnType<Tx["order"]["findUnique"]>>>;

/**
 * Credits money to an order and moves it forward. Shared by online and manual payments.
 * Runs inside the caller's transaction with the order row locked.
 */
async function creditOrder(tx: Tx, order: LockedOrder, payment: Payment, received: number, options: { revivable: boolean; now: Date }): Promise<{ orderConfirmed: boolean; refundDue: number; events: OutboxEventInput[] }> {
  const events: OutboxEventInput[] = [];
  const meta = (key: string) => ({ aggregateType: "order", aggregateId: order.id, dedupeKey: `${key}:${payment.id}` });
  const netPaidBefore = order.amountPaid - order.amountRefunded;
  const owedBefore = Math.max(0, order.total - netPaidBefore);

  const closed = order.status === "CANCELLED" || (order.status === "EXPIRED" && !options.revivable);
  // Money beyond what the order still owes goes back; so does all of it when the order is closed.
  const refundDue = closed ? received : Math.max(0, received - owedBefore);
  const amountPaid = order.amountPaid + received;

  let status = order.status;
  let orderConfirmed = false;
  if (!closed && (order.status === "PENDING_PAYMENT" || order.status === "EXPIRED")) {
    const needed = order.depositRequired ?? order.total;
    if (amountPaid - order.amountRefunded >= needed) {
      status = "CONFIRMED";
      orderConfirmed = true;
    }
  }

  await tx.order.update({
    where: { id: order.id },
    data: {
      amountPaid,
      paymentStatus: derivePaymentStatus(order.total, amountPaid, order.amountRefunded),
      status,
      version: { increment: 1 },
      ...(orderConfirmed ? { confirmedAt: options.now, expiresAt: null } : {}),
    },
  });
  if (refundDue > 0) await tx.payment.update({ where: { id: payment.id }, data: { refundDue } });

  await tx.orderEvent.create({
    data: {
      orderId: order.id,
      kind: "PAYMENT",
      actorType: payment.provider === "MANUAL" ? "STAFF" : "PROVIDER",
      actorId: payment.recordedById,
      note: `Payment received: ${formatMoney(received)} by ${channelLabel(payment.channel)}.`,
    },
  });

  if (orderConfirmed) {
    await tx.orderEvent.create({ data: { orderId: order.id, kind: "STATUS_CHANGE", fromStatus: order.status, toStatus: "CONFIRMED", actorType: "SYSTEM", note: order.status === "EXPIRED" ? "Payment arrived late; the order was reopened." : null } });
    if (order.status === "EXPIRED") {
      // The coupon use was given back at expiry; take it again now that the order is alive.
      const revived = await tx.couponRedemption.updateMany({ where: { orderId: order.id, status: "RELEASED" }, data: { status: "CONFIRMED" } });
      if (revived.count === 1) {
        const redemption = await tx.couponRedemption.findUnique({ where: { orderId: order.id } });
        if (redemption) await tx.coupon.update({ where: { id: redemption.couponId }, data: { usedCount: { increment: 1 } } });
      }
    } else {
      await confirmRedemption(tx, order.id);
    }
    const depositOnly = amountPaid - order.amountRefunded < order.total;
    events.push(...confirmationEvents(order, { depositOnly }));
  } else if (!closed && order.status !== "PENDING_PAYMENT" && order.status !== "EXPIRED") {
    // A balance payment on an order already in progress.
    const cleared = amountPaid - order.amountRefunded >= order.total;
    events.push(
      outboxEvent(
        "order.email",
        { orderId: order.id, template: "order-status", extra: { heading: cleared ? "Payment received in full" : "Payment received", message: cleared ? "we have received your balance. Your order is paid in full." : `we have received ${formatMoney(received)} towards your order.` } },
        meta("order.email.balance"),
      ),
    );
  }

  if (refundDue > 0) {
    const reason = closed
      ? `A payment of ${formatMoney(received)} arrived for an order that is ${order.status === "CANCELLED" ? "cancelled" : "expired and can no longer be fulfilled"}. Refund it.`
      : owedBefore === 0
        ? `A second payment of ${formatMoney(received)} arrived for an order that was already paid. Refund it.`
        : `The customer paid ${formatMoney(refundDue)} more than was due. Refund the difference.`;
    await tx.payment.update({ where: { id: payment.id }, data: { reviewReason: reason } });
    events.push(
      staffEmailEvent(
        "staff-payment-review",
        { orderNumber: order.orderNumber, reference: payment.reference, reason, adminUrl: `${env.NEXT_PUBLIC_SITE_URL}/admin/payments/${payment.id}` },
        // Filed under the order, which every payment path drains; the email log still points at the payment.
        { aggregateType: "order", aggregateId: order.id, related: { type: "payment", id: payment.id }, dedupeKey: `staff.payment_review:${payment.id}`, setting: "paymentNeedsReview" },
      ),
    );
  }
  return { orderConfirmed, refundDue, events };
}

async function lockPaymentByReference(tx: Tx, reference: string): Promise<Payment | null> {
  await tx.$queryRaw`SELECT "id" FROM "payments" WHERE "reference" = ${reference} FOR UPDATE`;
  return tx.payment.findUnique({ where: { reference } });
}

async function lockOrderRow(tx: Tx, orderId: string): Promise<LockedOrder> {
  await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${orderId}::uuid FOR UPDATE`;
  return tx.order.findUniqueOrThrow({ where: { id: orderId } });
}

/**
 * Records what the provider says about a payment and updates the order accordingly
 * (ARCHITECTURE §10.6). Safe to call any number of times with the same result.
 */
export async function applyVerifiedResult(reference: string, verified: VerifiedTransaction, options: { revivable?: boolean; now?: Date } = {}): Promise<ApplyOutcome> {
  const now = options.now ?? new Date();
  return prisma.$transaction(async (tx) => {
    const payment = await lockPaymentByReference(tx, reference);
    if (!payment) return { outcome: "unknown_reference" as const };
    const base = { orderId: payment.orderId, paymentId: payment.id };

    // Repeats stop here. This is what makes duplicate webhooks and double page loads harmless.
    if (FINAL_PAYMENT_STATES.includes(payment.status)) return { outcome: "already_final" as const, ...base };

    if (verified.status === "pending") {
      if (payment.status === "INITIATED") await tx.payment.update({ where: { id: payment.id }, data: { status: "PENDING" } });
      return { outcome: "pending" as const, ...base };
    }

    if (verified.status === "failed" || verified.status === "abandoned") {
      const next = verified.status === "failed" ? "FAILED" : "ABANDONED";
      if (payment.status !== next) {
        await tx.payment.update({
          where: { id: payment.id },
          data: { status: next, failureReason: verified.message?.slice(0, 200) ?? null, providerTransactionId: verified.providerTransactionId ?? payment.providerTransactionId, channel: verified.channel ?? payment.channel },
        });
      }
      return { outcome: "failed" as const, ...base };
    }

    // ── The provider confirms money was received. ──
    const order = await lockOrderRow(tx, payment.orderId);
    const details = {
      providerTransactionId: verified.providerTransactionId,
      amountReceived: verified.amount,
      fees: verified.fees,
      channel: verified.channel,
      cardBrand: verified.cardBrand,
      cardLast4: verified.cardLast4,
      bank: verified.bank,
      paidAt: verified.paidAt ?? now,
      failureReason: null,
    };

    const reviewReason =
      verified.currency !== payment.currency
        ? `Paid in ${verified.currency} but the order is in ${payment.currency}.`
        : verified.amount < payment.amount
          ? `Underpaid: received ${formatMoney(verified.amount)} of ${formatMoney(payment.amount)}.`
          : null;

    if (reviewReason) {
      // Held for a person to decide: nothing is credited to the order yet.
      await tx.payment.update({ where: { id: payment.id }, data: { ...details, status: "NEEDS_REVIEW", reviewReason } });
      await tx.orderEvent.create({ data: { orderId: order.id, kind: "PAYMENT", actorType: "PROVIDER", note: `Payment needs review. ${reviewReason}`, visibleToCustomer: false } });
      await enqueue(tx, [
        staffEmailEvent(
          "staff-payment-review",
          { orderNumber: order.orderNumber, reference: payment.reference, reason: reviewReason, adminUrl: `${env.NEXT_PUBLIC_SITE_URL}/admin/payments/${payment.id}` },
          { aggregateType: "order", aggregateId: order.id, related: { type: "payment", id: payment.id }, dedupeKey: `staff.payment_review:${payment.id}`, setting: "paymentNeedsReview" },
        ),
      ]);
      return { outcome: "needs_review" as const, ...base };
    }

    const updated = await tx.payment.update({ where: { id: payment.id }, data: { ...details, status: "SUCCEEDED" } });
    const credit = await creditOrder(tx, order, updated, verified.amount, { revivable: options.revivable ?? false, now });
    await enqueue(tx, credit.events);
    return { outcome: "succeeded" as const, ...base, orderConfirmed: credit.orderConfirmed, refundDue: credit.refundDue };
  });
}

/**
 * Asks the provider about a payment and applies the answer. This is what the return page,
 * the retry page and the scheduled re-check call; the webhook calls it too, because a webhook
 * is treated as a prompt to check, not as proof (ARCHITECTURE §10.5).
 */
export async function verifyPayment(reference: string, source: "WEBHOOK" | "VERIFY" | "RECONCILE" = "VERIFY"): Promise<ApplyOutcome> {
  const payment = await prisma.payment.findUnique({ where: { reference }, include: { order: { select: { id: true, status: true, scheduledFor: true, idempotencyKey: true, pricingSnapshot: true } } } });
  if (!payment) return { outcome: "unknown_reference" };
  if (FINAL_PAYMENT_STATES.includes(payment.status)) return { outcome: "already_final", orderId: payment.orderId, paymentId: payment.id };
  if (payment.provider !== "PAYSTACK") return { outcome: "already_final", orderId: payment.orderId, paymentId: payment.id };

  const verified = await requireProvider().verify(reference);

  // A late payment can reopen an expired order only if it can still be made: the date has not
  // passed, and any stock it needs can be set aside again (ARCHITECTURE §10.6).
  let revivable = false;
  let reheld = false;
  if (verified.status === "success" && payment.order.status === "EXPIRED") {
    const stillAhead = payment.order.scheduledFor.getTime() > Date.now();
    const snapshot = (payment.order.pricingSnapshot ?? {}) as Partial<PricingSnapshot>;
    if (stillAhead) {
      if (snapshot.stockHold) {
        reheld = await reholdStock(payment.order.idempotencyKey, new Date(Date.now() + 10 * 60 * 1000));
        revivable = reheld;
      } else {
        revivable = true;
      }
    }
  }

  const outcome = await applyVerifiedResult(reference, verified, { revivable });
  if (reheld && !outcome.orderConfirmed) await releaseHold(payment.order.idempotencyKey).catch((error) => logger.error("payment.release_rehold_failed", { reference, error }));

  // One log entry per distinct answer; repeats of the same answer are skipped quietly.
  await prisma.paymentEvent
    .createMany({
      data: [
        {
          provider: "PAYSTACK",
          source,
          eventType: `verify.${verified.status}`,
          dedupeKey: `${source.toLowerCase()}:${reference}:${verified.status}:${verified.providerTransactionId ?? "none"}`,
          reference,
          paymentId: payment.id,
          payload: { status: verified.status, amount: verified.amount, currency: verified.currency, channel: verified.channel, message: verified.message },
          processedAt: new Date(),
        },
      ],
      skipDuplicates: true,
    })
    .catch((error) => logger.error("payment.event_log_failed", { reference, error }));

  return outcome;
}

// ─────────────────────────────── Webhooks ───────────────────────────────

export type WebhookResponse = { status: number; body: string; orderId?: string };

/**
 * Handles a Paystack webhook (ARCHITECTURE §10.5): authenticate from the raw body, record the
 * event once, verify with the provider, apply. Answers 200 only when our side has committed,
 * so a failure here makes Paystack deliver again.
 */
export async function handlePaystackWebhook(rawBody: string, signature: string | null): Promise<WebhookResponse> {
  const active = getProvider();
  if (!active) return { status: 503, body: "payments not configured" };

  const parsed = active.parseWebhook(rawBody, signature);
  if (!parsed.ok) {
    logger.warn("webhook.rejected", { reason: parsed.reason });
    return parsed.reason === "bad_signature" ? { status: 401, body: "invalid signature" } : { status: 400, body: "invalid payload" };
  }
  const { event } = parsed;

  // Record the delivery once. The unique key turns every repeat into a no-op insert.
  const inserted = await prisma.paymentEvent.createMany({
    data: [{ provider: "PAYSTACK", source: "WEBHOOK", eventType: event.eventType, dedupeKey: event.dedupeKey, reference: event.reference, payload: event.payload as PrismaTypes.InputJsonValue }],
    skipDuplicates: true,
  });
  const record = await prisma.paymentEvent.findUniqueOrThrow({ where: { provider_dedupeKey: { provider: "PAYSTACK", dedupeKey: event.dedupeKey } } });
  // Seen before and finished: nothing to do. (Seen before but unfinished: process it again.)
  if (inserted.count === 0 && record.processedAt) return { status: 200, body: "duplicate" };
  const recordId = record.id;

  try {
    let orderId: string | undefined;
    if (event.kind === "charge") {
      const outcome = await verifyPayment(event.reference, "WEBHOOK");
      orderId = outcome.orderId;
      if (outcome.paymentId) await prisma.paymentEvent.update({ where: { id: recordId }, data: { paymentId: outcome.paymentId } });
    } else if (event.kind === "refund") {
      orderId = await applyRefundUpdate({ reference: event.reference, providerRefundId: event.providerRefundId, status: event.status, amount: event.amount });
    }
    await prisma.paymentEvent.update({ where: { id: recordId }, data: { processedAt: new Date(), error: null } });
    return { status: 200, body: "ok", orderId };
  } catch (error) {
    logger.error("webhook.processing_failed", { eventType: event.eventType, reference: event.reference, error });
    await prisma.paymentEvent.update({ where: { id: recordId }, data: { error: error instanceof Error ? error.message.slice(0, 300) : "error" } }).catch(() => undefined);
    return { status: 500, body: "processing failed" };
  }
}

// ─────────────────────────────── Re-checks ───────────────────────────────

/** Re-verifies unfinished online payments older than `olderThanMs` (ARCHITECTURE §10.8). Returns how many changed state. */
export async function reverifyStalePayments(olderThanMs = 2 * 60 * 1000, limit = 25): Promise<number> {
  if (!getProvider()) return 0;
  const stale = await prisma.payment.findMany({
    where: { provider: "PAYSTACK", status: { in: ["INITIATED", "PENDING"] }, createdAt: { lt: new Date(Date.now() - olderThanMs), gt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000) } },
    select: { reference: true },
    orderBy: { createdAt: "asc" },
    take: limit,
  });
  let changed = 0;
  for (const { reference } of stale) {
    try {
      const outcome = await verifyPayment(reference, "VERIFY");
      if (outcome.outcome !== "pending") changed += 1;
    } catch (error) {
      logger.warn("payment.reverify_failed", { reference, error });
    }
  }
  return changed;
}

/** Re-verifies one order's unfinished payments. Called when the order is viewed. */
export async function reverifyOrderPayments(orderId: string, olderThanMs = 2 * 60 * 1000): Promise<boolean> {
  if (!isOrderId(orderId) || !getProvider()) return false;
  const pending = await prisma.payment.findMany({
    where: { orderId, provider: "PAYSTACK", status: { in: ["INITIATED", "PENDING"] }, createdAt: { lt: new Date(Date.now() - olderThanMs) } },
    select: { reference: true },
  });
  let changed = false;
  for (const { reference } of pending) {
    try {
      const outcome = await verifyPayment(reference, "VERIFY");
      if (outcome.outcome !== "pending") changed = true;
    } catch (error) {
      logger.warn("payment.reverify_failed", { reference, error });
    }
  }
  return changed;
}

// ─────────────────────────────── Manual payments and reviews ───────────────────────────────

export const MANUAL_METHODS = ["cash", "bank_transfer", "pos", "other"] as const;
export type ManualMethod = (typeof MANUAL_METHODS)[number];

/** Records money staff received directly (cash, transfer, POS). Managers only; always with a note. */
export async function recordManualPayment(input: { orderId: string; amount: number; method: ManualMethod; note: string }, actor: Actor): Promise<{ paymentId: string; orderConfirmed: boolean }> {
  if (!isOrderId(input.orderId)) throw errors.notFound("That order");
  const note = input.note.trim().slice(0, 400);
  if (!note) throw errors.invalid("Add a note saying how the money was received.", { note: ["Add a note saying how the money was received."] });
  if (!Number.isInteger(input.amount) || input.amount <= 0) throw errors.invalid("Enter the amount received.", { amount: ["Enter the amount received."] });

  return prisma.$transaction(async (tx) => {
    const order = await lockOrderRow(tx, input.orderId);
    if (order.status === "CANCELLED" || order.status === "EXPIRED") throw new AppError("order_closed", "This order is closed. Reopen it by placing a new order.");
    const owed = balanceDue(order);
    if (input.amount > owed) throw errors.invalid(`Only ${formatMoney(owed)} is outstanding on this order.`, { amount: [`Only ${formatMoney(owed)} is outstanding.`] });
    const attempt = (await tx.payment.count({ where: { orderId: order.id } })) + 1;
    const payment = await tx.payment.create({
      data: {
        orderId: order.id,
        provider: "MANUAL",
        purpose: order.status === "PENDING_PAYMENT" ? (input.amount < owed ? "DEPOSIT" : "FULL") : "BALANCE",
        reference: `${order.orderNumber}-M${attempt}-${shortId(6)}`,
        status: "SUCCEEDED",
        amount: input.amount,
        amountReceived: input.amount,
        currency: order.currency,
        channel: input.method,
        paidAt: new Date(),
        attempt,
        recordedById: actor.id,
        note,
      },
    });
    const credit = await creditOrder(tx, order, payment, input.amount, { revivable: false, now: new Date() });
    await enqueue(tx, credit.events);
    return { paymentId: payment.id, orderConfirmed: credit.orderConfirmed };
  });
}

/**
 * Staff decision on a payment held for review: accept what was received as a part-payment.
 * (The other decision, sending it back, is an ordinary refund.)
 */
export async function acceptReviewedPayment(paymentId: string, actor: Actor): Promise<{ orderId: string; orderConfirmed: boolean }> {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "payments" WHERE "id" = ${paymentId}::uuid FOR UPDATE`;
    const payment = await tx.payment.findUnique({ where: { id: paymentId } });
    if (!payment) throw errors.notFound("That payment");
    if (payment.status !== "NEEDS_REVIEW") throw errors.conflict("This payment is not waiting for review.");
    if (payment.amountReceived <= 0) throw errors.conflict("Nothing was received on this payment.");
    const order = await lockOrderRow(tx, payment.orderId);
    if (payment.currency !== order.currency) throw errors.conflict("This payment is in a different currency and cannot be accepted. Refund it instead.");
    // The hold is resolved. (creditOrder sets a new reason if part of the money must go back.)
    const updated = await tx.payment.update({ where: { id: payment.id }, data: { status: "SUCCEEDED", reviewReason: null, note: `Accepted after review by ${actor.name ?? "staff"}.` } });
    const credit = await creditOrder(tx, order, updated, payment.amountReceived, { revivable: false, now: new Date() });
    await enqueue(tx, credit.events);
    return { orderId: order.id, orderConfirmed: credit.orderConfirmed };
  });
}

// ─────────────────────────────── Refunds ───────────────────────────────

export type RefundRequest = { paymentId: string; amount: number; reason: string; idempotencyKey: string };

/**
 * Starts a refund (ARCHITECTURE §10.9). The database refuses anything beyond what the payment
 * received; the idempotency key makes a double submission return the first refund.
 */
export async function requestRefund(input: RefundRequest, actor: Actor): Promise<{ refundId: string; orderId: string; status: string }> {
  const reason = input.reason.trim().slice(0, 400);
  if (!reason) throw errors.invalid("Give a reason for the refund.", { reason: ["Give a reason for the refund."] });
  if (!Number.isInteger(input.amount) || input.amount <= 0) throw errors.invalid("Enter the amount to refund.", { amount: ["Enter the amount to refund."] });

  const existing = await prisma.refund.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
  if (existing) return { refundId: existing.id, orderId: existing.orderId, status: existing.status };

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "payments" WHERE "id" = ${input.paymentId}::uuid FOR UPDATE`;
    const payment = await tx.payment.findUnique({ where: { id: input.paymentId }, include: { refunds: true, order: true } });
    if (!payment) throw errors.notFound("That payment");
    if (!["SUCCEEDED", "NEEDS_REVIEW"].includes(payment.status) || payment.amountReceived <= 0) throw errors.conflict("Only a payment that was received can be refunded.");
    const inFlight = payment.refunds.filter((refund) => refund.status === "REQUESTED" || refund.status === "PENDING").reduce((total, refund) => total + refund.amount, 0);
    const refundable = payment.amountReceived - payment.amountRefunded - inFlight;
    if (input.amount > refundable) {
      throw errors.invalid(refundable > 0 ? `At most ${formatMoney(refundable)} can still be refunded on this payment.` : "This payment has already been refunded in full.", {
        amount: [refundable > 0 ? `At most ${formatMoney(refundable)} can be refunded.` : "Nothing is left to refund."],
      });
    }

    const refund = await tx.refund.create({
      data: { paymentId: payment.id, orderId: payment.orderId, amount: input.amount, reason, status: "REQUESTED", idempotencyKey: input.idempotencyKey, initiatedById: actor.id, initiatedByName: actor.name },
    });
    await tx.orderEvent.create({
      data: { orderId: payment.orderId, kind: "REFUND", actorType: "STAFF", actorId: actor.id, actorName: actor.name, note: `Refund of ${formatMoney(input.amount)} started.` },
    });

    if (payment.provider === "PAYSTACK") {
      await enqueue(tx, [
        outboxEvent("refund.process", { refundId: refund.id }, { aggregateType: "order", aggregateId: payment.orderId, dedupeKey: `refund.process:${refund.id}` }),
        outboxEvent(
          "email.send",
          { template: "refund-update", to: payment.order.customerEmail, data: { order: { orderNumber: payment.order.orderNumber, customerName: payment.order.customerName }, amount: input.amount, state: "requested", note: "" }, relatedType: "order", relatedId: payment.orderId },
          { aggregateType: "order", aggregateId: payment.orderId, dedupeKey: `email.refund_requested:${refund.id}` },
        ),
      ]);
      return { refundId: refund.id, orderId: payment.orderId, status: "REQUESTED" };
    }

    // Money received by hand is returned by hand: recording the refund settles it.
    await settleRefund(tx, refund.id, "PROCESSED", null);
    return { refundId: refund.id, orderId: payment.orderId, status: "PROCESSED" };
  });
}

/** Applies a refund's final state to the payment and the order. Safe to repeat. */
async function settleRefund(tx: Tx, refundId: string, status: "PROCESSED" | "FAILED", failureReason: string | null): Promise<string | null> {
  await tx.$queryRaw`SELECT "id" FROM "refunds" WHERE "id" = ${refundId}::uuid FOR UPDATE`;
  const refund = await tx.refund.findUnique({ where: { id: refundId }, include: { payment: true, order: true } });
  if (!refund || refund.status === "PROCESSED" || refund.status === "FAILED") return refund?.orderId ?? null;
  const now = new Date();

  if (status === "FAILED") {
    await tx.refund.update({ where: { id: refund.id }, data: { status: "FAILED", failureReason: failureReason?.slice(0, 300) ?? "The payment provider declined the refund.", processedAt: now } });
    await tx.orderEvent.create({ data: { orderId: refund.orderId, kind: "REFUND", actorType: "PROVIDER", note: `Refund of ${formatMoney(refund.amount)} failed.`, visibleToCustomer: false } });
    await enqueue(tx, [
      staffEmailEvent(
        "staff-system-alert",
        { title: `Refund failed on order ${refund.order.orderNumber}`, detail: `A refund of ${formatMoney(refund.amount)} could not be completed: ${failureReason ?? "no reason given"}. Arrange it with the customer directly.`, adminUrl: `${env.NEXT_PUBLIC_SITE_URL}/admin/orders/${refund.orderId}` },
        { aggregateType: "order", aggregateId: refund.orderId, dedupeKey: `staff.refund_failed:${refund.id}` },
      ),
    ]);
    return refund.orderId;
  }

  await tx.refund.update({ where: { id: refund.id }, data: { status: "PROCESSED", processedAt: now, failureReason: null } });
  await tx.payment.update({
    where: { id: refund.paymentId },
    data: { amountRefunded: { increment: refund.amount }, refundDue: Math.max(0, refund.payment.refundDue - refund.amount), ...(refund.payment.refundDue - refund.amount <= 0 ? { reviewReason: null } : {}) },
  });
  const order = await lockOrderRow(tx, refund.orderId);
  const amountRefunded = order.amountRefunded + refund.amount;
  await tx.order.update({ where: { id: order.id }, data: { amountRefunded, paymentStatus: derivePaymentStatus(order.total, order.amountPaid, amountRefunded), version: { increment: 1 } } });
  await tx.orderEvent.create({ data: { orderId: order.id, kind: "REFUND", actorType: refund.payment.provider === "MANUAL" ? "STAFF" : "PROVIDER", actorName: refund.payment.provider === "MANUAL" ? refund.initiatedByName : null, note: `Refund of ${formatMoney(refund.amount)} completed.` } });
  const events: OutboxEventInput[] = [
    outboxEvent(
      "email.send",
      { template: "refund-update", to: order.customerEmail, data: { order: { orderNumber: order.orderNumber, customerName: order.customerName }, amount: refund.amount, state: "processed", note: "" }, relatedType: "order", relatedId: order.id },
      { aggregateType: "order", aggregateId: order.id, dedupeKey: `email.refund_processed:${refund.id}` },
    ),
  ];
  if (order.userId) {
    events.push(outboxEvent("notify.user", { userId: order.userId, type: "payment", title: "Refund sent", body: `${formatMoney(refund.amount)} has been refunded for order ${order.orderNumber}.`, href: `/account/orders/${order.id}` }, { aggregateType: "order", aggregateId: order.id, dedupeKey: `notify.refund:${refund.id}` }));
  }
  await enqueue(tx, events);
  return order.id;
}

/** Sends a requested refund to the provider. Called from the outbox; throws to be retried when the provider is unreachable. */
export async function processRefund(refundId: string): Promise<void> {
  const refund = await prisma.refund.findUnique({ where: { id: refundId }, include: { payment: true } });
  if (!refund || refund.status !== "REQUESTED") return;
  try {
    const result = await requireProvider().refund({ reference: refund.payment.reference, amount: refund.amount, currency: refund.payment.currency, reason: refund.reason });
    await prisma.$transaction(async (tx) => {
      if (result.status === "processed") {
        await tx.refund.update({ where: { id: refund.id }, data: { providerRefundId: result.providerRefundId } });
        await settleRefund(tx, refund.id, "PROCESSED", null);
      } else if (result.status === "failed") {
        await settleRefund(tx, refund.id, "FAILED", result.message);
      } else {
        await tx.refund.updateMany({ where: { id: refund.id, status: "REQUESTED" }, data: { status: "PENDING", providerRefundId: result.providerRefundId } });
      }
    });
  } catch (error) {
    if (error instanceof ProviderError && !error.retryable) {
      await prisma.$transaction((tx) => settleRefund(tx, refund.id, "FAILED", error.message));
      return;
    }
    throw error;
  }
}

/** Applies news about a refund from a webhook or a status check. Returns the order id when a refund was matched. */
export async function applyRefundUpdate(update: { reference: string; providerRefundId: string | null; status: "pending" | "processed" | "failed"; amount: number | null }): Promise<string | undefined> {
  if (update.status === "pending") return undefined;
  const payment = await prisma.payment.findUnique({ where: { reference: update.reference }, select: { id: true } });
  if (!payment) return undefined;
  const open = await prisma.refund.findMany({ where: { paymentId: payment.id, status: { in: ["REQUESTED", "PENDING"] } }, orderBy: { createdAt: "asc" } });
  const match = open.find((refund) => update.providerRefundId && refund.providerRefundId === update.providerRefundId) ?? open.find((refund) => update.amount === null || refund.amount === update.amount);
  if (!match) return undefined;
  const orderId = await prisma.$transaction((tx) => settleRefund(tx, match.id, update.status === "processed" ? "PROCESSED" : "FAILED", update.status === "failed" ? "The payment provider reported that the refund failed." : null));
  return orderId ?? undefined;
}

/** Asks the provider about refunds still pending after a while. Part of the scheduled jobs. */
export async function recheckPendingRefunds(olderThanMs = 30 * 60 * 1000, limit = 20): Promise<number> {
  const active = getProvider();
  if (!active) return 0;
  const pending = await prisma.refund.findMany({
    where: { status: "PENDING", providerRefundId: { not: null }, createdAt: { lt: new Date(Date.now() - olderThanMs) } },
    include: { payment: { select: { reference: true } } },
    take: limit,
  });
  let settled = 0;
  for (const refund of pending) {
    try {
      const status = await active.refundStatus(refund.providerRefundId!);
      if (status === "pending") continue;
      await applyRefundUpdate({ reference: refund.payment.reference, providerRefundId: refund.providerRefundId, status, amount: refund.amount });
      settled += 1;
    } catch (error) {
      logger.warn("refund.recheck_failed", { refundId: refund.id, error });
    }
  }
  return settled;
}

// ─────────────────────────────── Reconciliation ───────────────────────────────

/** Compares the provider's record of a period with ours and files every difference for staff (ARCHITECTURE §10.10). */
export async function runReconciliation(from: Date, to: Date): Promise<{ runId: string; issues: number; ok: boolean }> {
  const active = getProvider();
  const run = await prisma.reconciliationRun.create({ data: { provider: "PAYSTACK", periodStart: from, periodEnd: to } });
  if (!active) {
    await prisma.reconciliationRun.update({ where: { id: run.id }, data: { finishedAt: new Date(), ok: false, error: "Online payments are not configured." } });
    return { runId: run.id, issues: 0, ok: false };
  }

  try {
    const remote = await active.listTransactions(from, to);
    const remoteByReference = new Map(remote.map((transaction) => [transaction.reference, transaction]));
    const references = [...remoteByReference.keys()];
    const local = await prisma.payment.findMany({
      where: { provider: "PAYSTACK", OR: [{ reference: { in: references } }, { paidAt: { gte: from, lt: to } }] },
      select: { id: true, reference: true, status: true, amountReceived: true, amount: true, fees: true, amountRefunded: true },
    });

    // Heal first: a payment the provider shows as paid but we do not is usually a missed webhook.
    for (const payment of local) {
      const transaction = remoteByReference.get(payment.reference);
      if (transaction?.status === "success" && !FINAL_PAYMENT_STATES.includes(payment.status)) {
        await verifyPayment(payment.reference, "RECONCILE").catch((error) => logger.warn("reconcile.heal_failed", { reference: payment.reference, error }));
      }
    }
    const healed = await prisma.payment.findMany({
      where: { id: { in: local.map((payment) => payment.id) } },
      select: { reference: true, status: true, amountReceived: true, fees: true, amountRefunded: true },
    });
    const localByReference = new Map(healed.map((payment) => [payment.reference, payment]));

    const issues: { reference: string; issue: "MISSING_LOCALLY" | "MISSING_AT_PROVIDER" | "AMOUNT_MISMATCH" | "STATUS_MISMATCH"; details: Record<string, unknown> }[] = [];
    let matched = 0;
    for (const transaction of remote) {
      if (transaction.status !== "success") continue;
      const ours = localByReference.get(transaction.reference);
      if (!ours) issues.push({ reference: transaction.reference, issue: "MISSING_LOCALLY", details: { providerAmount: transaction.amount, paidAt: transaction.paidAt?.toISOString() ?? null } });
      else if (!["SUCCEEDED", "NEEDS_REVIEW"].includes(ours.status)) issues.push({ reference: transaction.reference, issue: "STATUS_MISMATCH", details: { providerStatus: "success", ourStatus: ours.status, providerAmount: transaction.amount } });
      else if (ours.amountReceived !== transaction.amount) issues.push({ reference: transaction.reference, issue: "AMOUNT_MISMATCH", details: { providerAmount: transaction.amount, ourAmount: ours.amountReceived } });
      else matched += 1;
    }
    for (const payment of healed) {
      if (payment.status !== "SUCCEEDED") continue;
      const transaction = remoteByReference.get(payment.reference);
      if (!transaction) issues.push({ reference: payment.reference, issue: "MISSING_AT_PROVIDER", details: { ourAmount: payment.amountReceived } });
      else if (transaction.status !== "success") issues.push({ reference: payment.reference, issue: "STATUS_MISMATCH", details: { providerStatus: transaction.status, ourStatus: payment.status } });
    }

    // Do not file the same unresolved difference twice.
    const alreadyOpen = await prisma.reconciliationItem.findMany({ where: { resolvedAt: null, reference: { in: issues.map((issue) => issue.reference) } }, select: { reference: true, issue: true } });
    const openKeys = new Set(alreadyOpen.map((item) => `${item.reference}:${item.issue}`));
    const fresh = issues.filter((issue) => !openKeys.has(`${issue.reference}:${issue.issue}`));
    if (fresh.length) {
      await prisma.reconciliationItem.createMany({ data: fresh.map((issue) => ({ runId: run.id, reference: issue.reference, issue: issue.issue, details: issue.details as PrismaTypes.InputJsonValue })) });
    }

    const successful = remote.filter((transaction) => transaction.status === "success");
    await prisma.reconciliationRun.update({
      where: { id: run.id },
      data: {
        finishedAt: new Date(),
        ok: true,
        summary: {
          providerCount: successful.length,
          localCount: healed.filter((payment) => payment.status === "SUCCEEDED").length,
          matched,
          newIssues: fresh.length,
          grossReceived: successful.reduce((total, transaction) => total + transaction.amount, 0),
          fees: successful.reduce((total, transaction) => total + (transaction.fees ?? 0), 0),
          refunded: healed.reduce((total, payment) => total + payment.amountRefunded, 0),
        },
      },
    });
    return { runId: run.id, issues: fresh.length, ok: true };
  } catch (error) {
    await prisma.reconciliationRun.update({ where: { id: run.id }, data: { finishedAt: new Date(), ok: false, error: error instanceof Error ? error.message.slice(0, 300) : "error" } });
    logger.error("reconcile.failed", { error });
    return { runId: run.id, issues: 0, ok: false };
  }
}

export async function resolveReconciliationItem(itemId: string, note: string, actor: Actor): Promise<void> {
  const trimmed = note.trim().slice(0, 400);
  if (!trimmed) throw errors.invalid("Say how this was resolved.", { note: ["Say how this was resolved."] });
  const result = await prisma.reconciliationItem.updateMany({ where: { id: itemId, resolvedAt: null }, data: { resolvedAt: new Date(), resolvedById: actor.id, resolutionNote: trimmed } });
  if (result.count === 0) throw errors.notFound("That item");
}

// ─────────────────────────────── Zero-total orders ───────────────────────────────

/** Records that an order needed no payment (a coupon covered it). Called inside order creation. */
export async function recordPaymentNotRequired(tx: Tx, order: { id: string; orderNumber: string; currency: string }): Promise<void> {
  await tx.payment.create({
    data: { orderId: order.id, provider: "NONE", purpose: "FULL", reference: `${order.orderNumber}-N1-${shortId(6)}`, status: "NOT_REQUIRED", amount: 0, currency: order.currency, paidAt: new Date(), note: "Nothing to pay." },
  });
}
