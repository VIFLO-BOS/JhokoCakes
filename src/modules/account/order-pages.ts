import "server-only";
import { logger } from "@/server/logger";
import { drainAfterResponse } from "@/server/outbox/dispatch";
import { getOrderByAccess, getOrderForCustomer, type OrderView, type PaymentView } from "@/modules/orders";
import { reverifyOrderPayments, verifyPayment } from "@/modules/payments";
import { paymentStatusForOrder } from "@/modules/account/queries";

/**
 * Loading an order for the pages a customer reaches from a payment page, an email or a private
 * link. Nothing in the address is trusted: access is proven by the session or the order's private
 * token, and payment results come from asking the provider (ARCHITECTURE §10.7).
 */

type Access = { userId: string | null; token: string | null };

async function quietly(label: string, context: Record<string, unknown>, task: () => Promise<unknown>): Promise<void> {
  try {
    await task();
  } catch (error) {
    logger.warn(label, { ...context, error });
  }
}

/** Unfinished payments are checked with the provider before an unpaid order is shown. */
async function refreshUnpaid(order: OrderView, reload: () => Promise<OrderView | null>): Promise<OrderView> {
  if (order.status !== "PENDING_PAYMENT" && order.status !== "EXPIRED") return order;
  await quietly("order_page.reverify_failed", { orderId: order.id }, () => reverifyOrderPayments(order.id, 0));
  return (await reload()) ?? order;
}

export type ConfirmationData = {
  order: OrderView;
  /** Status of the payment attempt named in the address, when it belongs to this order. */
  attempt: PaymentView["status"] | null;
};

/** The order-confirmation page: verifies the returning payment, then shows the order as it now stands. */
export async function loadConfirmation(orderNumber: string, access: Access, reference: string | null): Promise<ConfirmationData | null> {
  const read = () => getOrderByAccess({ orderNumber }, access);
  let order = await read();
  if (!order) return null;

  let attempt = reference ? await paymentStatusForOrder(order.id, reference) : null;
  if (reference && attempt) {
    await quietly("order_page.verify_failed", { orderId: order.id, reference }, () => verifyPayment(reference));
    order = (await read()) ?? order;
  }
  order = await refreshUnpaid(order, read);
  if (reference && attempt) attempt = await paymentStatusForOrder(order.id, reference);
  drainAfterResponse(order.id);
  return { order, attempt };
}

/** The pay page and the tracking page: an order opened by its owner or its private link. */
export async function loadOrderByLink(ref: { orderId?: string; orderNumber?: string }, access: Access): Promise<OrderView | null> {
  const read = () => getOrderByAccess(ref, access);
  const order = await read();
  if (!order) return null;
  const fresh = await refreshUnpaid(order, read);
  if (fresh.status !== order.status || fresh.amountPaid !== order.amountPaid) drainAfterResponse(order.id);
  return fresh;
}

/** The account order page: the signed-in customer's own order, with unfinished payments checked first. */
export async function loadCustomerOrder(userId: string, orderId: string): Promise<OrderView | null> {
  const read = () => getOrderForCustomer(userId, orderId);
  const order = await read();
  if (!order) return null;
  const fresh = await refreshUnpaid(order, read);
  if (fresh.status !== order.status || fresh.amountPaid !== order.amountPaid) drainAfterResponse(order.id);
  return fresh;
}
