import "server-only";
import type { Prisma as PrismaTypes } from "@prisma/client";
import { addDays, instantOf, isDateKey } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { prisma } from "@/server/db/prisma";
import type { Paginated } from "@/modules/catalog/types";
import { balanceDue, isOrderId, type OrderPaymentStatusValue, type OrderStatusValue } from "@/modules/orders";
import type { PaymentView, RefundView } from "@/modules/orders/types";

/**
 * Read-only payment queries for the staff dashboard (ARCHITECTURE §10.10). Every figure is
 * computed in the database from the stored payments and refunds; nothing here writes.
 */

export const PAYMENT_STATUSES = ["INITIATED", "PENDING", "SUCCEEDED", "FAILED", "ABANDONED", "EXPIRED", "NEEDS_REVIEW", "NOT_REQUIRED"] as const;
export type PaymentStatusValue = (typeof PAYMENT_STATUSES)[number];
export const PAYMENT_PROVIDERS = ["PAYSTACK", "MANUAL", "NONE"] as const;
export type PaymentProviderValue = (typeof PAYMENT_PROVIDERS)[number];

export type StaffPaymentFilters = {
  status?: PaymentStatusValue;
  provider?: PaymentProviderValue;
  /** Held for review, or money flagged to go back (`refundDue > 0`). */
  attention?: boolean;
  /** Our reference or the order number. */
  query?: string;
  /** Lagos calendar dates, inclusive, on the paid time. */
  paidFrom?: string;
  paidTo?: string;
  page?: number;
  pageSize?: number;
};

export type PaymentListRow = {
  id: string;
  reference: string;
  provider: PaymentProviderValue;
  purpose: PaymentView["purpose"];
  status: PaymentStatusValue;
  amount: number;
  amountReceived: number;
  amountRefunded: number;
  fees: number | null;
  refundDue: number;
  channel: string | null;
  paidAt: Date | null;
  createdAt: Date;
  orderId: string;
  orderNumber: string;
  customerName: string;
};

/** The condition for "needs attention": a payment held for review, or money that should go back. */
const NEEDS_ATTENTION: PrismaTypes.PaymentWhereInput = { OR: [{ status: "NEEDS_REVIEW" }, { refundDue: { gt: 0 } }] };

function paidRange(from?: string, to?: string): PrismaTypes.DateTimeNullableFilter | undefined {
  const range: PrismaTypes.DateTimeNullableFilter = {};
  if (from && isDateKey(from)) range.gte = instantOf(from, 0);
  if (to && isDateKey(to)) range.lt = instantOf(addDays(to, 1), 0);
  return range.gte || range.lt ? range : undefined;
}

export async function listPaymentsForStaff(filters: StaffPaymentFilters = {}): Promise<Paginated<PaymentListRow>> {
  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 25));
  const page = Math.max(1, filters.page ?? 1);
  const and: PrismaTypes.PaymentWhereInput[] = [];
  if (filters.status) and.push({ status: filters.status });
  if (filters.provider) and.push({ provider: filters.provider });
  if (filters.attention) and.push(NEEDS_ATTENTION);
  const paid = paidRange(filters.paidFrom, filters.paidTo);
  if (paid) and.push({ paidAt: paid });
  const query = filters.query?.trim().slice(0, 80);
  if (query) and.push({ OR: [{ reference: { contains: query, mode: "insensitive" } }, { order: { orderNumber: { contains: query.toUpperCase() } } }] });

  const where: PrismaTypes.PaymentWhereInput = and.length ? { AND: and } : {};
  const [rows, total] = await Promise.all([
    prisma.payment.findMany({
      where,
      include: { order: { select: { orderNumber: true, customerName: true } } },
      orderBy: [{ paidAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.payment.count({ where }),
  ]);
  return {
    items: rows.map((row) => ({
      id: row.id,
      reference: row.reference,
      provider: row.provider,
      purpose: row.purpose,
      status: row.status,
      amount: row.amount,
      amountReceived: row.amountReceived,
      amountRefunded: row.amountRefunded,
      fees: row.fees,
      refundDue: row.refundDue,
      channel: row.channel,
      paidAt: row.paidAt,
      createdAt: row.createdAt,
      orderId: row.orderId,
      orderNumber: row.order.orderNumber,
      customerName: row.order.customerName,
    })),
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}

/** Payments held for review or owing a refund. */
export async function countPaymentsNeedingAttention(): Promise<number> {
  return prisma.payment.count({ where: NEEDS_ATTENTION });
}

export type PaymentEventRow = { id: string; source: string; eventType: string; receivedAt: Date; processedAt: Date | null; error: string | null; signatureValid: boolean; summary: string };

export type PaymentDetail = PaymentView & {
  provider: PaymentProviderValue;
  currency: string;
  providerTransactionId: string | null;
  recordedByName: string | null;
  updatedAt: Date;
  /** What can still be refunded: received − refunded − refunds already in flight. */
  refundable: number;
  order: {
    id: string;
    orderNumber: string;
    status: OrderStatusValue;
    paymentStatus: OrderPaymentStatusValue;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    total: number;
    amountPaid: number;
    amountRefunded: number;
    balanceDue: number;
  };
  refunds: RefundView[];
  events: PaymentEventRow[];
};

/** A short line describing a stored provider payload, without showing the payload itself. */
function eventSummary(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const outer = payload as Record<string, unknown>;
  // Webhook payloads keep their fields under `data`; verification results keep them at the top.
  const record = outer.data && typeof outer.data === "object" && !Array.isArray(outer.data) ? (outer.data as Record<string, unknown>) : outer;
  const message = typeof record.message === "string" ? record.message : typeof record.gateway_response === "string" ? record.gateway_response : "";
  const parts: string[] = [];
  if (typeof record.status === "string") parts.push(`status ${record.status}`);
  if (typeof record.amount === "number" && Number.isInteger(record.amount)) parts.push(`amount ${formatMoney(record.amount)}`);
  if (typeof record.channel === "string") parts.push(record.channel.replace(/_/g, " "));
  if (message) parts.push(`“${message.slice(0, 120)}”`);
  return parts.join(" · ");
}

export const __test = { eventSummary };

export async function getPaymentForStaff(paymentId: string): Promise<PaymentDetail | null> {
  if (!isOrderId(paymentId)) return null;
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: {
      order: { select: { id: true, orderNumber: true, status: true, paymentStatus: true, customerName: true, customerEmail: true, customerPhone: true, total: true, amountPaid: true, amountRefunded: true } },
      refunds: { orderBy: { createdAt: "desc" } },
      events: { orderBy: { receivedAt: "desc" }, take: 100 },
    },
  });
  if (!payment) return null;
  const recordedBy = payment.recordedById ? await prisma.user.findUnique({ where: { id: payment.recordedById }, select: { name: true } }) : null;
  // Events may also have been stored before the payment was matched; find them by reference.
  const unmatched = await prisma.paymentEvent.findMany({ where: { reference: payment.reference, paymentId: null }, orderBy: { receivedAt: "desc" }, take: 50 });
  const events = [...payment.events, ...unmatched].sort((a, b) => b.receivedAt.getTime() - a.receivedAt.getTime());
  const inFlight = payment.refunds.filter((refund) => refund.status === "REQUESTED" || refund.status === "PENDING").reduce((total, refund) => total + refund.amount, 0);
  const receivable = payment.status === "SUCCEEDED" || payment.status === "NEEDS_REVIEW";

  return {
    id: payment.id,
    orderId: payment.orderId,
    provider: payment.provider,
    purpose: payment.purpose,
    reference: payment.reference,
    status: payment.status,
    amount: payment.amount,
    amountReceived: payment.amountReceived,
    amountRefunded: payment.amountRefunded,
    fees: payment.fees,
    channel: payment.channel,
    cardBrand: payment.cardBrand,
    cardLast4: payment.cardLast4,
    bank: payment.bank,
    paidAt: payment.paidAt,
    failureReason: payment.failureReason,
    reviewReason: payment.reviewReason,
    refundDue: payment.refundDue,
    attempt: payment.attempt,
    note: payment.note,
    createdAt: payment.createdAt,
    updatedAt: payment.updatedAt,
    currency: payment.currency,
    providerTransactionId: payment.providerTransactionId,
    recordedByName: recordedBy?.name ?? null,
    refundable: receivable ? Math.max(0, payment.amountReceived - payment.amountRefunded - inFlight) : 0,
    order: { ...payment.order, balanceDue: balanceDue(payment.order) },
    refunds: payment.refunds.map((refund) => ({
      id: refund.id,
      paymentId: refund.paymentId,
      amount: refund.amount,
      reason: refund.reason,
      status: refund.status,
      initiatedByName: refund.initiatedByName,
      failureReason: refund.failureReason,
      restocked: refund.restocked,
      createdAt: refund.createdAt,
      processedAt: refund.processedAt,
    })),
    events: events.map((event) => ({
      id: event.id,
      source: event.source,
      eventType: event.eventType,
      receivedAt: event.receivedAt,
      processedAt: event.processedAt,
      error: event.error,
      signatureValid: event.signatureValid,
      summary: eventSummary(event.payload),
    })),
  };
}

export type PaymentTotals = {
  /** Sum of `amountReceived` on SUCCEEDED payments whose `paidAt` falls in the range. */
  received: number;
  /** Sum of provider `fees` on those same payments. */
  fees: number;
  /** Sum of PROCESSED refunds whose `processedAt` falls in the range. */
  refunded: number;
  /** received − refunded − fees. */
  net: number;
  /** Number of SUCCEEDED payments in the range. */
  count: number;
  /** Sum of `amountReceived` on payments held for review (NEEDS_REVIEW) paid in the range: received but not yet credited. */
  heldForReview: number;
};

/** Money in and out over `[from, to)`. */
export async function paymentTotals(range: { from: Date; to: Date }): Promise<PaymentTotals> {
  const [received, refunded, held] = await Promise.all([
    prisma.payment.aggregate({ where: { status: "SUCCEEDED", paidAt: { gte: range.from, lt: range.to } }, _sum: { amountReceived: true, fees: true }, _count: { _all: true } }),
    prisma.refund.aggregate({ where: { status: "PROCESSED", processedAt: { gte: range.from, lt: range.to } }, _sum: { amount: true } }),
    prisma.payment.aggregate({ where: { status: "NEEDS_REVIEW", paidAt: { gte: range.from, lt: range.to } }, _sum: { amountReceived: true } }),
  ]);
  const gross = received._sum.amountReceived ?? 0;
  const fees = received._sum.fees ?? 0;
  const out = refunded._sum.amount ?? 0;
  return { received: gross, fees, refunded: out, net: gross - out - fees, count: received._count._all, heldForReview: held._sum.amountReceived ?? 0 };
}

export type ReconciliationSummary = { providerCount: number; localCount: number; matched: number; newIssues: number; grossReceived: number; fees: number; refunded: number };

export type ReconciliationRunRow = {
  id: string;
  periodStart: Date;
  periodEnd: Date;
  startedAt: Date;
  finishedAt: Date | null;
  ok: boolean;
  error: string | null;
  summary: Partial<ReconciliationSummary> | null;
  openItems: number;
  resolvedItems: number;
};

export async function listReconciliationRuns(limit = 20): Promise<ReconciliationRunRow[]> {
  const runs = await prisma.reconciliationRun.findMany({ orderBy: { startedAt: "desc" }, take: Math.min(100, Math.max(1, limit)), include: { items: { select: { resolvedAt: true } } } });
  return runs.map((run) => ({
    id: run.id,
    periodStart: run.periodStart,
    periodEnd: run.periodEnd,
    startedAt: run.startedAt,
    finishedAt: run.finishedAt,
    ok: run.ok,
    error: run.error,
    summary: run.summary && typeof run.summary === "object" ? (run.summary as Partial<ReconciliationSummary>) : null,
    openItems: run.items.filter((item) => item.resolvedAt === null).length,
    resolvedItems: run.items.filter((item) => item.resolvedAt !== null).length,
  }));
}

export type ReconciliationItemRow = {
  id: string;
  reference: string;
  issue: "MISSING_LOCALLY" | "MISSING_AT_PROVIDER" | "AMOUNT_MISMATCH" | "STATUS_MISMATCH";
  details: Record<string, unknown>;
  createdAt: Date;
  periodStart: Date;
  /** Our payment with this reference, when there is one. */
  payment: { id: string; orderId: string; orderNumber: string } | null;
};

export async function listOpenReconciliationItems(limit = 100): Promise<ReconciliationItemRow[]> {
  const items = await prisma.reconciliationItem.findMany({ where: { resolvedAt: null }, orderBy: { createdAt: "desc" }, take: limit, include: { run: { select: { periodStart: true } } } });
  const payments = items.length
    ? await prisma.payment.findMany({ where: { reference: { in: items.map((item) => item.reference) } }, select: { id: true, reference: true, orderId: true, order: { select: { orderNumber: true } } } })
    : [];
  const byReference = new Map(payments.map((payment) => [payment.reference, payment]));
  return items.map((item) => {
    const payment = byReference.get(item.reference);
    return {
      id: item.id,
      reference: item.reference,
      issue: item.issue,
      details: item.details && typeof item.details === "object" ? (item.details as Record<string, unknown>) : {},
      createdAt: item.createdAt,
      periodStart: item.run.periodStart,
      payment: payment ? { id: payment.id, orderId: payment.orderId, orderNumber: payment.order.orderNumber } : null,
    };
  });
}
