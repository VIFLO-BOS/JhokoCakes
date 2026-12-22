import "server-only";
import { addDays, compareDateKeys, formatInstant, formatRelative, type DateKey } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { pluralise } from "@/lib/utils";
import { prisma } from "@/server/db/prisma";
import { col } from "@/server/db/mongo";
import { env } from "@/server/env";
import type { Permission } from "@/server/auth/permissions";
import { outboxHealth } from "@/server/outbox/dispatch";
import { ORDER_STATUSES, type OrderStatusValue } from "@/modules/orders/state";
import { paymentsConfigured } from "@/modules/payments";
import { getSettings } from "@/modules/settings";

export * from "@/modules/analytics/params";

/**
 * Figures for the staff overview (ARCHITECTURE §8.3, §10). Every number is computed here from the
 * database, and each function's comment is the written definition shown beside the figure.
 *
 * Day boundaries are Lagos time. Timestamps are stored as UTC in `timestamp without time zone`
 * columns, so a Lagos calendar day is `("col" AT TIME ZONE 'UTC') AT TIME ZONE 'Africa/Lagos'`.
 */

export type Range = { from: Date; to: Date };

function toNumber(value: unknown): number {
  if (typeof value === "bigint") return Number(value);
  if (typeof value === "number") return value;
  if (typeof value === "string") return Number(value) || 0;
  if (value && typeof value === "object" && "toNumber" in value && typeof (value as { toNumber: unknown }).toNumber === "function") return (value as { toNumber: () => number }).toNumber();
  return 0;
}

// ─────────────────────────────── Revenue ───────────────────────────────

export type RevenueSummary = {
  /** Sum of `payments.amountReceived` with status SUCCEEDED and `paidAt` in the range. */
  gross: number;
  /** Sum of `refunds.amount` with status PROCESSED and `processedAt` in the range. */
  refunded: number;
  /** gross − refunded. */
  net: number;
  /** Sum of `payments.fees` on the same SUCCEEDED payments as gross. */
  fees: number;
  /** Distinct orders with at least one SUCCEEDED payment whose `paidAt` is in the range. */
  paidOrders: number;
  /** net ÷ paidOrders, rounded to the nearest kobo; 0 when there are no paid orders. */
  averageOrderValue: number;
};

export const REVENUE_DEFINITIONS = {
  net: "Money received (successful payments by paid time) minus refunds completed in the same period. Provider fees are not deducted.",
  averageOrderValue: "Net revenue divided by the number of orders that received a successful payment in the period.",
} as const;

export async function revenueSummary(range: Range): Promise<RevenueSummary> {
  const [paid, refunds] = await Promise.all([
    prisma.$queryRaw<{ gross: unknown; fees: unknown; paidOrders: unknown }[]>`
      SELECT COALESCE(SUM("amountReceived"), 0) AS "gross",
             COALESCE(SUM("fees"), 0) AS "fees",
             COUNT(DISTINCT "orderId") AS "paidOrders"
      FROM "payments"
      WHERE "status" = 'SUCCEEDED' AND "paidAt" >= ${range.from} AND "paidAt" < ${range.to}`,
    prisma.$queryRaw<{ refunded: unknown }[]>`
      SELECT COALESCE(SUM("amount"), 0) AS "refunded"
      FROM "refunds"
      WHERE "status" = 'PROCESSED' AND "processedAt" >= ${range.from} AND "processedAt" < ${range.to}`,
  ]);
  const gross = toNumber(paid[0]?.gross);
  const fees = toNumber(paid[0]?.fees);
  const paidOrders = toNumber(paid[0]?.paidOrders);
  const refunded = toNumber(refunds[0]?.refunded);
  const net = gross - refunded;
  return { gross, refunded, net, fees, paidOrders, averageOrderValue: paidOrders > 0 ? Math.round(net / paidOrders) : 0 };
}

// ─────────────────────────────── Orders ───────────────────────────────

export type OrderCounts = {
  /** Orders whose `placedAt` is in the range, any status, broken down by their current status. */
  placed: { total: number; byStatus: Record<OrderStatusValue, number> };
  /** Orders whose `completedAt` is in the range. */
  completed: number;
  /** Orders whose `cancelledAt` is in the range. */
  cancelled: number;
  /** Right now, regardless of the range. */
  queue: {
    /** Orders in PENDING_PAYMENT. */
    awaitingPayment: number;
    /** Orders in CONFIRMED: paid (or deposit paid), not started. */
    toPrepare: number;
    /** Orders in IN_PRODUCTION, READY_FOR_PICKUP or OUT_FOR_DELIVERY. */
    inProgress: number;
  };
};

function emptyStatusCounts(): Record<OrderStatusValue, number> {
  return Object.fromEntries(ORDER_STATUSES.map((status) => [status, 0])) as Record<OrderStatusValue, number>;
}

/** Current number of orders in each status (all time). Used by the order list tabs and the queue figures. */
export async function orderStatusCounts(): Promise<Record<OrderStatusValue, number>> {
  const rows = await prisma.order.groupBy({ by: ["status"], _count: { _all: true } });
  const counts = emptyStatusCounts();
  for (const row of rows) counts[row.status] = row._count._all;
  return counts;
}

export async function orderCounts(range: Range): Promise<OrderCounts> {
  const [placedRows, completed, cancelled, current] = await Promise.all([
    prisma.order.groupBy({ by: ["status"], where: { placedAt: { gte: range.from, lt: range.to } }, _count: { _all: true } }),
    prisma.order.count({ where: { completedAt: { gte: range.from, lt: range.to } } }),
    prisma.order.count({ where: { cancelledAt: { gte: range.from, lt: range.to } } }),
    orderStatusCounts(),
  ]);
  const byStatus = emptyStatusCounts();
  for (const row of placedRows) byStatus[row.status] = row._count._all;
  return {
    placed: { total: Object.values(byStatus).reduce((total, count) => total + count, 0), byStatus },
    completed,
    cancelled,
    queue: {
      awaitingPayment: current.PENDING_PAYMENT,
      toPrepare: current.CONFIRMED,
      inProgress: current.IN_PRODUCTION + current.READY_FOR_PICKUP + current.OUT_FOR_DELIVERY,
    },
  };
}

// ─────────────────────────────── Sales by day ───────────────────────────────

export type DaySales = {
  /** Lagos calendar date. */
  date: DateKey;
  /** Sum of `amountReceived` on SUCCEEDED payments paid that Lagos day. */
  gross: number;
  /** Distinct orders with a SUCCEEDED payment paid that Lagos day. */
  orders: number;
};

/** One entry per Lagos day from `fromKey` to `toKey` inclusive; days with no sales are zero. */
export async function salesByDay(range: Range & { fromKey: DateKey; toKey: DateKey }): Promise<DaySales[]> {
  const rows = await prisma.$queryRaw<{ day: string; gross: unknown; orders: unknown }[]>`
    SELECT to_char(date_trunc('day', ("paidAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Africa/Lagos'), 'YYYY-MM-DD') AS "day",
           COALESCE(SUM("amountReceived"), 0) AS "gross",
           COUNT(DISTINCT "orderId") AS "orders"
    FROM "payments"
    WHERE "status" = 'SUCCEEDED' AND "paidAt" >= ${range.from} AND "paidAt" < ${range.to}
    GROUP BY 1
    ORDER BY 1`;
  const byDay = new Map(rows.map((row) => [row.day, row]));
  const days: DaySales[] = [];
  for (let day = range.fromKey; compareDateKeys(day, range.toKey) <= 0; day = addDays(day, 1)) {
    const row = byDay.get(day);
    days.push({ date: day, gross: toNumber(row?.gross), orders: toNumber(row?.orders) });
    if (days.length > 400) break;
  }
  return days;
}

// ─────────────────────────────── Bestsellers ───────────────────────────────

export type Bestseller = {
  /** Product id when the line came from the catalogue; otherwise null (quotation lines). */
  productRef: string | null;
  /** Name as most recently sold. */
  name: string;
  /** Sum of `quantity`. */
  quantity: number;
  /** Sum of `lineTotal − discountAllocated`. */
  revenue: number;
};

/**
 * Items of orders that received a SUCCEEDED payment with `paidAt` in the range, grouped by
 * product (or by name for lines without one), ordered by quantity then revenue.
 */
export async function bestsellers(range: Range, limit = 5): Promise<Bestseller[]> {
  const rows = await prisma.$queryRaw<{ productRef: string | null; name: string; quantity: unknown; revenue: unknown }[]>`
    SELECT MAX(oi."productRef") AS "productRef",
           (ARRAY_AGG(oi."name" ORDER BY o."placedAt" DESC))[1] AS "name",
           SUM(oi."quantity") AS "quantity",
           SUM(oi."lineTotal" - oi."discountAllocated") AS "revenue"
    FROM "order_items" oi
    JOIN "orders" o ON o."id" = oi."orderId"
    WHERE oi."orderId" IN (
      SELECT DISTINCT p."orderId" FROM "payments" p
      WHERE p."status" = 'SUCCEEDED' AND p."paidAt" >= ${range.from} AND p."paidAt" < ${range.to}
    )
    GROUP BY COALESCE(oi."productRef", oi."name")
    ORDER BY SUM(oi."quantity") DESC, SUM(oi."lineTotal" - oi."discountAllocated") DESC
    LIMIT ${Math.min(50, Math.max(1, limit))}`;
  return rows.map((row) => ({ productRef: row.productRef, name: row.name, quantity: toNumber(row.quantity), revenue: toNumber(row.revenue) }));
}

// ─────────────────────────────── System alerts ───────────────────────────────

export type AlertSeverity = "danger" | "warning" | "info";

export type SystemAlert = {
  id: string;
  severity: AlertSeverity;
  /** One sentence. */
  message: string;
  href: string | null;
  linkLabel: string | null;
  /** Who may act on it: the overview only shows alerts the viewer can follow. */
  permission: Permission;
  /** Failed outbox events that can be put back in the queue from the alert. */
  failedEvents?: { id: string; type: string; lastError: string | null; createdAt: Date }[];
};

const OVERDUE_OUTBOX_MS = 15 * 60 * 1000;

/** Problems that need a person, most serious first. Each check is independent; one failing does not hide the others. */
export async function systemAlerts(): Promise<SystemAlert[]> {
  const alerts: SystemAlert[] = [];
  const settled = await Promise.allSettled([
    // 0. Outbox
    (async () => {
      const health = await outboxHealth();
      if (health.failed > 0) {
        const failed = await prisma.outboxEvent.findMany({ where: { status: "FAILED" }, orderBy: { createdAt: "desc" }, take: 10, select: { id: true, type: true, lastError: true, createdAt: true } });
        alerts.push({
          id: "outbox-failed",
          severity: "danger",
          message: `${pluralise(health.failed, "background task")} failed after every retry (emails, stock or refund updates). Retry once the cause is fixed.`,
          href: null,
          linkLabel: null,
          permission: "order:manage",
          failedEvents: failed,
        });
      }
      if (health.oldestPendingAt && Date.now() - health.oldestPendingAt.getTime() > OVERDUE_OUTBOX_MS) {
        alerts.push({
          id: "outbox-overdue",
          severity: "warning",
          message: `${pluralise(health.pending, "background task")} ${health.pending === 1 ? "is" : "are"} overdue; the oldest has waited since ${formatInstant(health.oldestPendingAt)}. Check that the scheduled job is running.`,
          href: null,
          linkLabel: null,
          permission: "order:manage",
        });
      }
    })(),
    // 1. Payments held for review or owing money back
    (async () => {
      const [review, refundDue] = await Promise.all([
        prisma.payment.count({ where: { status: "NEEDS_REVIEW" } }),
        prisma.payment.aggregate({ where: { refundDue: { gt: 0 } }, _count: { _all: true }, _sum: { refundDue: true } }),
      ]);
      if (review > 0) {
        alerts.push({ id: "payments-review", severity: "warning", message: `${pluralise(review, "payment")} ${review === 1 ? "is" : "are"} held for review (underpaid or wrong currency).`, href: "/admin/payments?attention=1", linkLabel: "Review payments", permission: "payment:read" });
      }
      if (refundDue._count._all > 0) {
        alerts.push({
          id: "payments-refund-due",
          severity: "warning",
          message: `${pluralise(refundDue._count._all, "payment")} ${refundDue._count._all === 1 ? "has" : "have"} ${formatMoney(refundDue._sum.refundDue ?? 0)} to give back (duplicates, overpayments or closed orders).`,
          href: "/admin/payments?attention=1",
          linkLabel: "See payments",
          permission: "payment:read",
        });
      }
    })(),
    // 2. Reconciliation differences
    (async () => {
      const open = await prisma.reconciliationItem.count({ where: { resolvedAt: null } });
      if (open > 0) alerts.push({ id: "reconciliation", severity: "warning", message: `${pluralise(open, "reconciliation difference")} with the payment provider ${open === 1 ? "is" : "are"} unresolved.`, href: "/admin/payments/reconciliation", linkLabel: "Reconcile", permission: "payment:read" });
    })(),
    // 3. Refunds stuck
    (async () => {
      const stuck = await prisma.refund.findMany({ where: { status: { in: ["REQUESTED", "PENDING"] }, createdAt: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } }, select: { paymentId: true, createdAt: true }, orderBy: { createdAt: "asc" }, take: 50 });
      if (stuck.length > 0) {
        const first = stuck[0]!;
        alerts.push({
          id: "refunds-stuck",
          severity: "warning",
          message: `${pluralise(stuck.length, "refund")} started more than a day ago ${stuck.length === 1 ? "has" : "have"} not been confirmed by the provider (oldest ${formatRelative(first.createdAt)}).`,
          href: stuck.length === 1 ? `/admin/payments/${first.paymentId}` : "/admin/payments",
          linkLabel: stuck.length === 1 ? "Open the payment" : "See payments",
          permission: "payment:read",
        });
      }
    })(),
    // 4. Settings
    (async () => {
      const [business, notifications] = await Promise.all([getSettings("business"), getSettings("notifications")]);
      const hasRecipient = notifications.staffRecipients.length > 0 || Boolean(env.STAFF_ALERT_EMAIL) || (!business.isPlaceholder && Boolean(business.email));
      if (!hasRecipient) alerts.push({ id: "staff-recipients", severity: "warning", message: "No staff email address is set, so new-order and payment alerts are not being sent to anyone.", href: "/admin/settings?tab=notifications", linkLabel: "Add a recipient", permission: "settings:write" });
      if (business.isPlaceholder) alerts.push({ id: "business-placeholder", severity: "info", message: "The business name, address and contact details are still the sample ones shown on receipts and the website.", href: "/admin/settings", linkLabel: "Update details", permission: "settings:write" });
    })(),
    // 5. Sample products
    (async () => {
      const samples = await (await col("products")).countDocuments({ isSample: true, status: { $ne: "archived" } });
      if (samples > 0) alerts.push({ id: "sample-products", severity: "info", message: `${pluralise(samples, "sample product")} from the starter catalogue ${samples === 1 ? "is" : "are"} still listed. Edit or archive ${samples === 1 ? "it" : "them"} before launch.`, href: "/admin/products", linkLabel: "Open products", permission: "catalog:write" });
    })(),
    // 6. Payment provider
    (async () => {
      if (!paymentsConfigured()) {
        alerts.push({ id: "payments-off", severity: "danger", message: "Online payments are not set up, so customers cannot pay at checkout.", href: "/admin/settings?tab=payments", linkLabel: "Payment settings", permission: "settings:write" });
      } else if (env.paystackIsSimulator) {
        alerts.push({ id: "payments-simulator", severity: "info", message: "Payments go to the local Paystack simulator, not to Paystack. No real money moves.", href: null, linkLabel: null, permission: "dashboard:access" });
      }
    })(),
  ]);
  for (const result of settled) {
    if (result.status === "rejected") {
      alerts.push({ id: `check-failed-${alerts.length}`, severity: "warning", message: "One of the health checks could not run right now. Reload the page to try again.", href: null, linkLabel: null, permission: "dashboard:access" });
    }
  }
  const rank: Record<AlertSeverity, number> = { danger: 0, warning: 1, info: 2 };
  return alerts.sort((a, b) => rank[a.severity] - rank[b.severity]);
}
