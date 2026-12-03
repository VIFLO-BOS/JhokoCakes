/**
 * Order states and the moves between them (ARCHITECTURE §10.3). Pure: no database.
 * Anything not listed here is rejected, whoever asks.
 */

export const ORDER_STATUSES = ["PENDING_PAYMENT", "CONFIRMED", "IN_PRODUCTION", "READY_FOR_PICKUP", "OUT_FOR_DELIVERY", "COMPLETED", "CANCELLED", "EXPIRED"] as const;
export type OrderStatusValue = (typeof ORDER_STATUSES)[number];

export const ORDER_PAYMENT_STATUSES = ["UNPAID", "PARTIALLY_PAID", "PAID", "PARTIALLY_REFUNDED", "REFUNDED"] as const;
export type OrderPaymentStatusValue = (typeof ORDER_PAYMENT_STATUSES)[number];

export type Fulfilment = "DELIVERY" | "PICKUP";

/** Every permitted move. */
export const ORDER_TRANSITIONS: Record<OrderStatusValue, readonly OrderStatusValue[]> = {
  PENDING_PAYMENT: ["CONFIRMED", "EXPIRED", "CANCELLED"],
  // A late payment can revive an expired order when it can still be fulfilled.
  EXPIRED: ["CONFIRMED"],
  CONFIRMED: ["IN_PRODUCTION", "CANCELLED"],
  IN_PRODUCTION: ["READY_FOR_PICKUP", "OUT_FOR_DELIVERY", "CANCELLED"],
  READY_FOR_PICKUP: ["COMPLETED", "CANCELLED"],
  OUT_FOR_DELIVERY: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

/** Moves only the system makes, driven by payments and the clock. Staff cannot request these directly. */
const SYSTEM_ONLY: ReadonlySet<string> = new Set(["PENDING_PAYMENT>CONFIRMED", "PENDING_PAYMENT>EXPIRED", "EXPIRED>CONFIRMED"]);

export const ACTIVE_STATUSES: readonly OrderStatusValue[] = ["CONFIRMED", "IN_PRODUCTION", "READY_FOR_PICKUP", "OUT_FOR_DELIVERY"];
export const FINAL_STATUSES: readonly OrderStatusValue[] = ["COMPLETED", "CANCELLED", "EXPIRED"];

export function canTransition(from: OrderStatusValue, to: OrderStatusValue): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}

export type TransitionCheck = { ok: true; needsBalanceOverride: boolean } | { ok: false; reason: string };

/**
 * May a member of staff move this order to `to`?
 * `needsBalanceOverride` is true when the order still has a balance and is about to leave the
 * kitchen: a manager must confirm with a reason.
 */
export function checkStaffTransition(order: { status: OrderStatusValue; fulfilmentMethod: Fulfilment; total: number; amountPaid: number; amountRefunded: number }, to: OrderStatusValue): TransitionCheck {
  if (!canTransition(order.status, to)) return { ok: false, reason: `An order that is ${label(order.status).toLowerCase()} cannot be moved to ${label(to).toLowerCase()}.` };
  if (SYSTEM_ONLY.has(`${order.status}>${to}`)) return { ok: false, reason: "This change happens automatically when payment is received." };
  if (to === "READY_FOR_PICKUP" && order.fulfilmentMethod !== "PICKUP") return { ok: false, reason: "This order is for delivery, not pickup." };
  if (to === "OUT_FOR_DELIVERY" && order.fulfilmentMethod !== "DELIVERY") return { ok: false, reason: "This order is for pickup, not delivery." };
  const balance = order.total - (order.amountPaid - order.amountRefunded);
  const leavingKitchen = to === "READY_FOR_PICKUP" || to === "OUT_FOR_DELIVERY" || to === "COMPLETED";
  return { ok: true, needsBalanceOverride: leavingKitchen && balance > 0 };
}

/** The statuses staff can choose next for an order, in the order they should be offered. */
export function nextStaffStatuses(order: { status: OrderStatusValue; fulfilmentMethod: Fulfilment; total: number; amountPaid: number; amountRefunded: number }): OrderStatusValue[] {
  return ORDER_TRANSITIONS[order.status].filter((to) => checkStaffTransition(order, to).ok);
}

/** Derives the order-level payment status from the money actually received and returned. */
export function derivePaymentStatus(total: number, amountPaid: number, amountRefunded: number): OrderPaymentStatusValue {
  // An order a coupon covered completely has nothing to pay.
  if (total <= 0 && amountPaid <= 0) return "PAID";
  if (amountPaid <= 0) return "UNPAID";
  if (amountRefunded >= amountPaid) return "REFUNDED";
  if (amountRefunded > 0) return "PARTIALLY_REFUNDED";
  if (amountPaid >= total) return "PAID";
  return "PARTIALLY_PAID";
}

/** What remains to be paid on an order (never negative). */
export function balanceDue(order: { total: number; amountPaid: number; amountRefunded: number; status: OrderStatusValue }): number {
  if (order.status === "CANCELLED" || order.status === "EXPIRED") return 0;
  return Math.max(0, order.total - (order.amountPaid - order.amountRefunded));
}

/** The amount that must be paid next: the deposit while unconfirmed, otherwise the whole balance. */
export function amountDueNow(order: { total: number; amountPaid: number; amountRefunded: number; status: OrderStatusValue; depositRequired: number | null }): number {
  const balance = balanceDue(order);
  if (balance === 0) return 0;
  if (order.status === "PENDING_PAYMENT" && order.depositRequired !== null) {
    return Math.max(0, Math.min(balance, order.depositRequired - order.amountPaid));
  }
  return balance;
}

const LABELS: Record<OrderStatusValue, string> = {
  PENDING_PAYMENT: "Awaiting payment",
  CONFIRMED: "Confirmed",
  IN_PRODUCTION: "Being prepared",
  READY_FOR_PICKUP: "Ready for pickup",
  OUT_FOR_DELIVERY: "Out for delivery",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  EXPIRED: "Not completed",
};

export function label(status: OrderStatusValue): string {
  return LABELS[status];
}

/** The sentence a customer reads when their order reaches a status. */
export function customerMessage(status: OrderStatusValue, method: Fulfilment): string {
  switch (status) {
    case "CONFIRMED":
      return "your order is confirmed and in our schedule.";
    case "IN_PRODUCTION":
      return "we have started preparing your order.";
    case "READY_FOR_PICKUP":
      return "your order is ready to collect.";
    case "OUT_FOR_DELIVERY":
      return "your order is on its way to you.";
    case "COMPLETED":
      return method === "DELIVERY" ? "your order has been delivered. We hope you enjoy every bite." : "your order has been collected. We hope you enjoy every bite.";
    case "CANCELLED":
      return "your order has been cancelled.";
    case "EXPIRED":
      return "your order was not completed because payment did not arrive in time.";
    case "PENDING_PAYMENT":
      return "your order is waiting for payment.";
  }
}

/** The steps shown on a tracking timeline for a fulfilment method. */
export function timelineSteps(method: Fulfilment): OrderStatusValue[] {
  return ["CONFIRMED", "IN_PRODUCTION", method === "DELIVERY" ? "OUT_FOR_DELIVERY" : "READY_FOR_PICKUP", "COMPLETED"];
}
