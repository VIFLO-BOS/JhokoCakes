import "server-only";
import { dateKeyAt, dateKeyToDbDate, dbDateToDateKey, formatSlot } from "@/lib/dates";
import { prisma } from "@/server/db/prisma";
import { ACTIVE_STATUSES, type Fulfilment, type OrderStatusValue } from "@/modules/orders/state";
import type { PaymentView, RefundView } from "@/modules/orders/types";
import { OPEN_ORDER_STATUSES } from "@/modules/account/types";

/**
 * Reads for the customer's own account area. Every function takes the account id from the
 * caller's session: never pass an id that came from a request.
 */

// ─────────────────────────────── Payments ───────────────────────────────

/** A payment as its customer may see it: no fees, review notes or provider internals. */
export type CustomerPayment = Pick<PaymentView, "id" | "reference" | "provider" | "purpose" | "status" | "amount" | "amountReceived" | "amountRefunded" | "channel" | "cardBrand" | "cardLast4" | "bank" | "paidAt" | "failureReason" | "createdAt"> & {
  orderId: string;
  orderNumber: string;
  refunds: Pick<RefundView, "id" | "amount" | "status" | "createdAt" | "processedAt">[];
};

/** Attempts that never became a payment. They are noise in a customer's history. */
const UNFINISHED_ATTEMPTS = ["INITIATED", "ABANDONED", "EXPIRED"] as const;

/** Every payment on the customer's orders, newest first, with any refunds made against it. */
export async function listPaymentsForCustomer(userId: string, limit = 100): Promise<CustomerPayment[]> {
  const rows = await prisma.payment.findMany({
    where: { order: { userId }, status: { notIn: [...UNFINISHED_ATTEMPTS] } },
    orderBy: { createdAt: "desc" },
    take: Math.min(200, Math.max(1, limit)),
    select: {
      id: true,
      reference: true,
      provider: true,
      purpose: true,
      status: true,
      amount: true,
      amountReceived: true,
      amountRefunded: true,
      channel: true,
      cardBrand: true,
      cardLast4: true,
      bank: true,
      paidAt: true,
      failureReason: true,
      createdAt: true,
      order: { select: { id: true, orderNumber: true } },
      refunds: { orderBy: { createdAt: "asc" }, select: { id: true, amount: true, status: true, createdAt: true, processedAt: true } },
    },
  });
  return rows.map(({ order, ...payment }) => ({ ...payment, orderId: order.id, orderNumber: order.orderNumber }));
}

/**
 * The status of one payment attempt on an order, or null when the reference does not belong to
 * that order. The return page uses it to decide whether a reference in the address is worth
 * verifying, and to tell a declined or abandoned attempt from one still in progress.
 */
export async function paymentStatusForOrder(orderId: string, reference: string): Promise<PaymentView["status"] | null> {
  if (!reference || reference.length > 100) return null;
  const payment = await prisma.payment.findFirst({ where: { orderId, reference }, select: { status: true } });
  return payment?.status ?? null;
}

// ─────────────────────────────── Orders ───────────────────────────────

export type UpcomingOrder = {
  id: string;
  orderNumber: string;
  status: OrderStatusValue;
  fulfilmentMethod: Fulfilment;
  /** "YYYY-MM-DD" in business time. */
  scheduledDate: string;
  slotLabel: string | null;
  total: number;
  /** "Red velvet cake × 1, Zobo × 6" */
  itemSummary: string;
};

/** The customer's confirmed and in-progress orders due today or later, soonest first. */
export async function listUpcomingOrdersForCustomer(userId: string, limit = 5): Promise<UpcomingOrder[]> {
  const rows = await prisma.order.findMany({
    where: { userId, status: { in: [...ACTIVE_STATUSES] }, scheduledDate: { gte: dateKeyToDbDate(dateKeyAt(new Date())) } },
    orderBy: [{ scheduledFor: "asc" }],
    take: Math.min(20, Math.max(1, limit)),
    select: {
      id: true,
      orderNumber: true,
      status: true,
      fulfilmentMethod: true,
      scheduledDate: true,
      slotStart: true,
      slotEnd: true,
      total: true,
      items: { orderBy: { position: "asc" }, select: { name: true, quantity: true } },
    },
  });
  return rows.map((order) => {
    const summary = order.items.map((item) => `${item.name} × ${item.quantity}`);
    return {
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      fulfilmentMethod: order.fulfilmentMethod,
      scheduledDate: dbDateToDateKey(order.scheduledDate),
      slotLabel: order.slotStart !== null && order.slotEnd !== null ? formatSlot(order.slotStart, order.slotEnd) : null,
      total: order.total,
      itemSummary: summary.length > 3 ? `${summary.slice(0, 3).join(", ")} and ${summary.length - 3} more` : summary.join(", "),
    };
  });
}

/** Orders that are unpaid, being made or on their way. An account with any of these cannot be deleted. */
export async function countOpenOrders(userId: string): Promise<number> {
  return prisma.order.count({ where: { userId, status: { in: [...OPEN_ORDER_STATUSES] } } });
}

// ─────────────────────────────── Identity ───────────────────────────────

/**
 * The account's email and whether it is verified, read from the database rather than the
 * session cookie's short cache, so a verification completed on another device counts at once.
 */
export async function getEmailState(userId: string): Promise<{ email: string; emailVerified: boolean } | null> {
  return prisma.user.findUnique({ where: { id: userId }, select: { email: true, emailVerified: true } });
}

/** Removes the account row. Sessions and sign-in methods go with it; orders stay, detached from the account. */
export async function deleteUserRow(userId: string): Promise<void> {
  await prisma.user.delete({ where: { id: userId } });
}
