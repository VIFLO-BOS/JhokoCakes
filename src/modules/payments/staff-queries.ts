import "server-only";
import { prisma } from "@/server/db/prisma";
import { STAFF_ROLES } from "@/server/auth/permissions";
import { isOrderId } from "@/modules/orders";

/**
 * Extra read-only lookups for the staff payment screens that `queries.ts` does not cover.
 * Nothing here writes.
 */

export type PaymentOrderContext = {
  /** The account that placed the order; null for guest checkout or a deleted account. */
  userId: string | null;
  /** Whether that account is a customer (staff accounts have no customer page). */
  accountIsCustomer: boolean;
  /** When set, paying this much confirms the order; otherwise the full total does. */
  depositRequired: number | null;
  currency: string;
};

/** Who placed a payment's order and what confirms it. Null when the order does not exist. */
export async function getPaymentOrderContext(orderId: string): Promise<PaymentOrderContext | null> {
  if (!isOrderId(orderId)) return null;
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { userId: true, depositRequired: true, currency: true, user: { select: { role: true } } } });
  if (!order) return null;
  const role = order.user?.role ?? "customer";
  return {
    userId: order.userId,
    accountIsCustomer: Boolean(order.user) && !(STAFF_ROLES as readonly string[]).includes(role),
    depositRequired: order.depositRequired,
    currency: order.currency,
  };
}
