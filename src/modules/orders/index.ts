import "server-only";
import type { Prisma as PrismaTypes } from "@prisma/client";
import { dateKeyToDbDate, dbDateToDateKey, formatDateKey, formatInstant, formatSlot, instantOf, isDateKey } from "@/lib/dates";
import { normalisePhone } from "@/lib/phone";
import { AppError, errors } from "@/lib/result";
import { Prisma, prisma, type Tx } from "@/server/db/prisma";
import { env } from "@/server/env";
import type { EmailOrder } from "@/server/email/templates";
import { enqueue, outboxEvent, type OutboxEventInput } from "@/server/outbox/enqueue";
import { derivedToken, verifyDerivedToken } from "@/server/request";
import { releaseRedemption } from "@/modules/promotions";
import { getSettings } from "@/modules/settings";
import type { Paginated } from "@/modules/catalog/types";
import {
  ACTIVE_STATUSES,
  amountDueNow,
  balanceDue,
  checkStaffTransition,
  customerMessage,
  derivePaymentStatus,
  label,
  type OrderStatusValue,
} from "@/modules/orders/state";
import { fulfilmentUpdateSchema, type FulfilmentUpdateInput, type OrderItemView, type OrderListRow, type OrderView, type StaffOrderFilters } from "@/modules/orders/types";

export * from "@/modules/orders/state";
export * from "@/modules/orders/types";

/**
 * Orders (ARCHITECTURE §10). Everything an order needs was copied into PostgreSQL when it was
 * placed, so nothing in this file reads the product catalogue.
 */

export type Actor = { type: "SYSTEM" | "CUSTOMER" | "STAFF" | "PROVIDER"; id: string | null; name: string | null };
export const SYSTEM_ACTOR: Actor = { type: "SYSTEM", id: null, name: null };

/** What order creation stores to explain its totals later. */
export type PricingSnapshot = {
  engine: 1;
  taxMode: "off" | "inclusive" | "exclusive";
  taxRatePercent: number;
  taxLabel: string | null;
  /** True when stock was set aside in MongoDB for this order. */
  stockHold: boolean;
  deliveryFreeByThreshold?: boolean;
  couponType?: string | null;
};

const ORDER_INCLUDE = {
  items: { orderBy: { position: "asc" }, include: { customisations: { orderBy: { position: "asc" } } } },
  events: { orderBy: { createdAt: "asc" } },
  delivery: true,
  payments: { orderBy: { createdAt: "asc" } },
  refunds: { orderBy: { createdAt: "asc" } },
} satisfies PrismaTypes.OrderInclude;

type FullOrder = PrismaTypes.OrderGetPayload<{ include: typeof ORDER_INCLUDE }>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isOrderId(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

// ─────────────────────────────── Private links ───────────────────────────────

/** The private token that opens one order without signing in. */
export function trackingToken(orderId: string): string {
  return derivedToken("order", orderId);
}

export function trackPath(order: { id: string; orderNumber: string }): string {
  return `/track-order?order=${encodeURIComponent(order.orderNumber)}&t=${trackingToken(order.id)}`;
}

export function payPath(order: { id: string }): string {
  return `/pay/${order.id}?t=${trackingToken(order.id)}`;
}

export function confirmationPath(order: { id: string; orderNumber: string }): string {
  return `/order-confirmation?order=${encodeURIComponent(order.orderNumber)}&t=${trackingToken(order.id)}`;
}

// ─────────────────────────────── Views ───────────────────────────────

function customisationValue(row: FullOrder["items"][number]["customisations"][number]): string {
  if (row.choiceLabel) return row.choiceLabel;
  if (row.textValue) return row.textValue;
  const assets = Array.isArray(row.assets) ? row.assets.length : 0;
  return assets ? `${assets} image${assets === 1 ? "" : "s"}` : "";
}

function fulfilmentSummary(order: FullOrder): string {
  const delivery = order.delivery;
  if (order.fulfilmentMethod === "PICKUP") {
    if (delivery?.pickupLocationName) return `Pickup at ${delivery.pickupLocationName}${delivery.pickupAddress ? `, ${delivery.pickupAddress}` : ""}`;
    return "Pickup";
  }
  const parts = [delivery?.line1, delivery?.city].filter(Boolean).join(", ");
  return parts ? `Delivery to ${parts}${delivery?.zoneName ? ` (${delivery.zoneName})` : ""}` : "Delivery";
}

function scheduledLabel(order: Pick<FullOrder, "scheduledDate" | "slotStart" | "slotEnd">): string {
  const date = formatDateKey(dbDateToDateKey(order.scheduledDate));
  return order.slotStart !== null && order.slotEnd !== null ? `${date}, ${formatSlot(order.slotStart, order.slotEnd)}` : date;
}

function itemView(item: FullOrder["items"][number]): OrderItemView {
  return {
    id: item.id,
    position: item.position,
    productRef: item.productRef,
    productSlug: item.productSlug,
    name: item.name,
    productType: item.productType,
    categoryName: item.categoryName,
    image: (item.image as OrderItemView["image"]) ?? null,
    variantLabel: item.variantLabel,
    sku: item.sku,
    unitBasePrice: item.unitBasePrice,
    unitOptionsTotal: item.unitOptionsTotal,
    unitPrice: item.unitPrice,
    quantity: item.quantity,
    lineTotal: item.lineTotal,
    discountAllocated: item.discountAllocated,
    note: item.note,
    customisations: item.customisations.map((row) => ({
      id: row.id,
      groupKey: row.groupKey,
      groupLabel: row.groupLabel,
      kind: row.kind,
      value: customisationValue(row),
      priceDelta: row.priceDelta,
      assets: (Array.isArray(row.assets) ? row.assets : []) as OrderItemView["customisations"][number]["assets"],
    })),
  };
}

/** Converts a database order into the shape pages use. `forCustomer` removes staff-only detail. */
export function toOrderView(order: FullOrder, options: { forCustomer: boolean }): OrderView {
  const snapshot = (order.pricingSnapshot ?? {}) as Partial<PricingSnapshot>;
  const money = { total: order.total, amountPaid: order.amountPaid, amountRefunded: order.amountRefunded, status: order.status, depositRequired: order.depositRequired };
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    userId: order.userId,
    source: order.source,
    status: order.status,
    statusLabel: label(order.status),
    paymentStatus: order.paymentStatus,
    fulfilmentMethod: order.fulfilmentMethod,
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    customerPhone: order.customerPhone,
    currency: order.currency,
    subtotal: order.subtotal,
    discountTotal: order.discountTotal,
    deliveryFee: order.deliveryFee,
    taxTotal: order.taxTotal,
    taxIncluded: order.taxIncluded,
    taxLabel: snapshot.taxLabel ?? null,
    total: order.total,
    amountPaid: order.amountPaid,
    amountRefunded: order.amountRefunded,
    depositRequired: order.depositRequired,
    balanceDue: balanceDue(money),
    amountDueNow: amountDueNow(money),
    couponCode: order.couponCode,
    scheduledDate: dbDateToDateKey(order.scheduledDate),
    slotStart: order.slotStart,
    slotEnd: order.slotEnd,
    scheduledLabel: scheduledLabel(order),
    fulfilmentSummary: fulfilmentSummary(order),
    notes: order.notes,
    placedAt: order.placedAt,
    confirmedAt: order.confirmedAt,
    completedAt: order.completedAt,
    cancelledAt: order.cancelledAt,
    cancelReason: order.cancelReason,
    expiresAt: order.expiresAt,
    version: order.version,
    items: order.items.map(itemView),
    events: order.events
      .filter((event) => !options.forCustomer || event.visibleToCustomer)
      .map((event) => ({
        id: event.id,
        kind: event.kind,
        fromStatus: event.fromStatus,
        toStatus: event.toStatus,
        actorType: event.actorType,
        actorName: options.forCustomer && event.actorType === "STAFF" ? "Jhoko Cakes" : event.actorName,
        note: event.note,
        visibleToCustomer: event.visibleToCustomer,
        createdAt: event.createdAt,
      })),
    delivery: order.delivery
      ? {
          method: order.delivery.method,
          status: order.delivery.status,
          zoneName: order.delivery.zoneName,
          fee: order.delivery.fee,
          recipientName: order.delivery.recipientName,
          recipientPhone: order.delivery.recipientPhone,
          line1: order.delivery.line1,
          line2: order.delivery.line2,
          city: order.delivery.city,
          state: order.delivery.state,
          landmark: order.delivery.landmark,
          instructions: order.delivery.instructions,
          pickupLocationName: order.delivery.pickupLocationName,
          pickupAddress: order.delivery.pickupAddress,
          riderName: order.delivery.riderName,
          riderPhone: order.delivery.riderPhone,
          dispatchedAt: order.delivery.dispatchedAt,
          completedAt: order.delivery.completedAt,
          note: options.forCustomer ? null : order.delivery.note,
        }
      : null,
    payments: order.payments
      // Customers do not need to see attempts that were never completed.
      .filter((payment) => !options.forCustomer || !["INITIATED", "ABANDONED", "EXPIRED"].includes(payment.status))
      .map((payment) => ({
        id: payment.id,
        orderId: payment.orderId,
        provider: payment.provider,
        purpose: payment.purpose,
        reference: payment.reference,
        status: payment.status,
        amount: payment.amount,
        amountReceived: payment.amountReceived,
        amountRefunded: payment.amountRefunded,
        fees: options.forCustomer ? null : payment.fees,
        channel: payment.channel,
        cardBrand: payment.cardBrand,
        cardLast4: payment.cardLast4,
        bank: payment.bank,
        paidAt: payment.paidAt,
        failureReason: payment.failureReason,
        reviewReason: options.forCustomer ? null : payment.reviewReason,
        refundDue: options.forCustomer ? 0 : payment.refundDue,
        attempt: payment.attempt,
        note: options.forCustomer ? null : payment.note,
        createdAt: payment.createdAt,
      })),
    refunds: order.refunds.map((refund) => ({
      id: refund.id,
      paymentId: refund.paymentId,
      amount: refund.amount,
      reason: options.forCustomer ? "" : refund.reason,
      status: refund.status,
      initiatedByName: options.forCustomer ? null : refund.initiatedByName,
      failureReason: options.forCustomer ? null : refund.failureReason,
      restocked: refund.restocked,
      createdAt: refund.createdAt,
      processedAt: refund.processedAt,
    })),
    trackPath: trackPath(order),
    payPath: payPath(order),
  };
}

const LIST_SELECT = {
  id: true,
  orderNumber: true,
  status: true,
  paymentStatus: true,
  fulfilmentMethod: true,
  source: true,
  customerName: true,
  customerEmail: true,
  customerPhone: true,
  total: true,
  amountPaid: true,
  amountRefunded: true,
  scheduledDate: true,
  slotStart: true,
  slotEnd: true,
  placedAt: true,
  items: { orderBy: { position: "asc" }, select: { name: true, quantity: true, image: true } },
} satisfies PrismaTypes.OrderSelect;

type ListOrder = PrismaTypes.OrderGetPayload<{ select: typeof LIST_SELECT }>;

function toListRow(order: ListOrder): OrderListRow {
  const summary = order.items.map((item) => `${item.name} × ${item.quantity}`);
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    paymentStatus: order.paymentStatus,
    fulfilmentMethod: order.fulfilmentMethod,
    source: order.source,
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    customerPhone: order.customerPhone,
    total: order.total,
    amountPaid: order.amountPaid,
    amountRefunded: order.amountRefunded,
    scheduledDate: dbDateToDateKey(order.scheduledDate),
    slotLabel: order.slotStart !== null && order.slotEnd !== null ? formatSlot(order.slotStart, order.slotEnd) : null,
    placedAt: order.placedAt,
    itemCount: order.items.reduce((total, item) => total + item.quantity, 0),
    itemSummary: summary.length > 3 ? `${summary.slice(0, 3).join(", ")} and ${summary.length - 3} more` : summary.join(", "),
    firstImage: (order.items[0]?.image as OrderListRow["firstImage"]) ?? null,
  };
}

// ─────────────────────────────── Reads ───────────────────────────────

async function loadFull(where: PrismaTypes.OrderWhereUniqueInput, client: Tx | typeof prisma = prisma): Promise<FullOrder | null> {
  return client.order.findUnique({ where, include: ORDER_INCLUDE });
}

/** Any order, with staff-only detail. The caller must already have checked the staff permission. */
export async function getOrderForStaff(orderId: string): Promise<OrderView | null> {
  if (!isOrderId(orderId)) return null;
  const order = await loadFull({ id: orderId });
  return order ? toOrderView(order, { forCustomer: false }) : null;
}

/** One of the signed-in customer's own orders. Returns null for anyone else's. */
export async function getOrderForCustomer(userId: string, orderId: string): Promise<OrderView | null> {
  if (!isOrderId(orderId)) return null;
  const order = await loadFull({ id: orderId });
  if (!order || order.userId !== userId) return null;
  return toOrderView(order, { forCustomer: true });
}

/**
 * An order for someone who may not be signed in: allowed for its owner, or for anyone holding
 * its private token (ARCHITECTURE §10.7). Used by the confirmation, payment and tracking pages.
 */
export async function getOrderByAccess(ref: { orderId?: string; orderNumber?: string }, access: { userId: string | null; token: string | null }): Promise<OrderView | null> {
  let order: FullOrder | null = null;
  if (ref.orderId && isOrderId(ref.orderId)) order = await loadFull({ id: ref.orderId });
  else if (ref.orderNumber && /^[A-Z0-9-]{6,30}$/i.test(ref.orderNumber)) order = await loadFull({ orderNumber: ref.orderNumber.toUpperCase() });
  if (!order) return null;
  const owns = Boolean(access.userId && order.userId === access.userId);
  const holdsToken = verifyDerivedToken("order", order.id, access.token);
  return owns || holdsToken ? toOrderView(order, { forCustomer: true }) : null;
}

/**
 * Looks an order up by its number together with the email or phone used to place it.
 * Returns the private tracking path, or null. The caller must rate-limit this and show one
 * uniform message on failure so order numbers cannot be probed.
 */
export async function findTrackPath(orderNumber: string, contact: string): Promise<string | null> {
  const number = orderNumber.trim().toUpperCase();
  if (!/^[A-Z0-9-]{6,30}$/.test(number)) return null;
  const order = await prisma.order.findUnique({ where: { orderNumber: number }, select: { id: true, orderNumber: true, customerEmail: true, customerPhone: true } });
  if (!order) return null;
  const typed = contact.trim();
  const emailMatches = typed.includes("@") && typed.toLowerCase() === order.customerEmail.toLowerCase();
  const phone = normalisePhone(typed);
  const phoneMatches = Boolean(phone && phone === order.customerPhone);
  return emailMatches || phoneMatches ? trackPath(order) : null;
}

export async function listOrdersForCustomer(userId: string, options: { page?: number; pageSize?: number } = {}): Promise<Paginated<OrderListRow>> {
  const pageSize = Math.min(50, Math.max(1, options.pageSize ?? 10));
  const page = Math.max(1, options.page ?? 1);
  // Orders abandoned before payment are noise in a customer's history.
  const where: PrismaTypes.OrderWhereInput = { userId, NOT: { status: "EXPIRED", amountPaid: 0 } };
  const [rows, total] = await Promise.all([
    prisma.order.findMany({ where, select: LIST_SELECT, orderBy: { placedAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
    prisma.order.count({ where }),
  ]);
  return { items: rows.map(toListRow), total, page, pageSize, pageCount: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function listOrdersForStaff(filters: StaffOrderFilters = {}): Promise<Paginated<OrderListRow>> {
  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 20));
  const page = Math.max(1, filters.page ?? 1);
  const and: PrismaTypes.OrderWhereInput[] = [];

  if (filters.status === "active") and.push({ status: { in: [...ACTIVE_STATUSES] } });
  else if (filters.status && filters.status !== "all") and.push({ status: filters.status });
  if (filters.paymentStatus) and.push({ paymentStatus: filters.paymentStatus });
  if (filters.method) and.push({ fulfilmentMethod: filters.method });
  if (filters.scheduledFrom && isDateKey(filters.scheduledFrom)) and.push({ scheduledDate: { gte: dateKeyToDbDate(filters.scheduledFrom) } });
  if (filters.scheduledTo && isDateKey(filters.scheduledTo)) and.push({ scheduledDate: { lte: dateKeyToDbDate(filters.scheduledTo) } });

  const query = filters.query?.trim().slice(0, 80);
  if (query) {
    const phone = normalisePhone(query);
    and.push({
      OR: [
        { orderNumber: { contains: query.toUpperCase() } },
        { customerEmail: { contains: query, mode: "insensitive" } },
        { customerName: { contains: query, mode: "insensitive" } },
        ...(phone ? [{ customerPhone: phone }] : [{ customerPhone: { contains: query.replace(/\s+/g, "") } }]),
      ],
    });
  }

  const orderBy: PrismaTypes.OrderOrderByWithRelationInput[] =
    filters.sort === "oldest"
      ? [{ placedAt: "asc" }]
      : filters.sort === "scheduled-asc"
        ? [{ scheduledFor: "asc" }]
        : filters.sort === "scheduled-desc"
          ? [{ scheduledFor: "desc" }]
          : filters.sort === "total-desc"
            ? [{ total: "desc" }]
            : [{ placedAt: "desc" }];

  const where: PrismaTypes.OrderWhereInput = and.length ? { AND: and } : {};
  const [rows, total] = await Promise.all([
    prisma.order.findMany({ where, select: LIST_SELECT, orderBy, skip: (page - 1) * pageSize, take: pageSize }),
    prisma.order.count({ where }),
  ]);
  return { items: rows.map(toListRow), total, page, pageSize, pageCount: Math.max(1, Math.ceil(total / pageSize)) };
}

/** Confirmed and in-progress orders due on or after today, soonest first. */
export async function listUpcomingOrders(fromDate: string, limit = 10): Promise<OrderListRow[]> {
  const rows = await prisma.order.findMany({
    where: { status: { in: [...ACTIVE_STATUSES] }, scheduledDate: { gte: dateKeyToDbDate(fromDate) } },
    select: LIST_SELECT,
    orderBy: [{ scheduledFor: "asc" }],
    take: limit,
  });
  return rows.map(toListRow);
}

export async function isAwaitingPayment(orderId: string): Promise<boolean> {
  if (!isOrderId(orderId)) return false;
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { status: true, expiresAt: true } });
  return Boolean(order && order.status === "PENDING_PAYMENT" && (!order.expiresAt || order.expiresAt > new Date()));
}

// ─────────────────────────────── Emails ───────────────────────────────

/** Everything an order email needs, read fresh. */
export async function buildEmailOrder(orderId: string): Promise<{ email: EmailOrder; to: string; userId: string | null; status: OrderStatusValue; method: "DELIVERY" | "PICKUP" } | null> {
  const order = await loadFull({ id: orderId });
  if (!order) return null;
  const site = env.NEXT_PUBLIC_SITE_URL;
  return {
    to: order.customerEmail,
    userId: order.userId,
    status: order.status,
    method: order.fulfilmentMethod,
    email: {
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      lines: order.items.map((item) => {
        const details = [item.variantLabel, ...item.customisations.map((row) => `${row.groupLabel}: ${customisationValue(row)}`)].filter(Boolean);
        return { name: item.name, detail: details.join("\n") || undefined, quantity: item.quantity, total: item.lineTotal };
      }),
      subtotal: order.subtotal,
      discountTotal: order.discountTotal,
      deliveryFee: order.deliveryFee,
      taxTotal: order.taxTotal,
      total: order.total,
      amountPaid: order.amountPaid - order.amountRefunded,
      fulfilment: fulfilmentSummary(order),
      scheduled: scheduledLabel(order),
      trackUrl: `${site}${trackPath(order)}`,
      payUrl: `${site}${payPath(order)}`,
    },
  };
}

// ─────────────────────────────── Side effects of confirmation ───────────────────────────────

type ConfirmableOrder = { id: string; orderNumber: string; userId: string | null; idempotencyKey: string; cartRef: string | null; pricingSnapshot: unknown; total: number };

/**
 * The side effects of an order becoming confirmed (ARCHITECTURE §10.1 step 15), as outbox events.
 * Called inside the transaction that confirms the order, from the payment and zero-total paths.
 */
export function confirmationEvents(order: ConfirmableOrder, options: { depositOnly: boolean }): OutboxEventInput[] {
  const meta = (key: string) => ({ aggregateType: "order", aggregateId: order.id, dedupeKey: `${key}:${order.id}` });
  const snapshot = (order.pricingSnapshot ?? {}) as Partial<PricingSnapshot>;
  const events: OutboxEventInput[] = [
    outboxEvent("order.email", { orderId: order.id, template: "order-confirmed", extra: { depositOnly: options.depositOnly } }, meta("order.email.confirmed")),
    outboxEvent("staff.new_order", { orderId: order.id }, meta("staff.new_order")),
    outboxEvent("stats.sale_recorded", { orderId: order.id }, meta("stats.sale_recorded")),
  ];
  if (snapshot.stockHold) events.push(outboxEvent("stock.commit", { checkoutKey: order.idempotencyKey }, meta("stock.commit")));
  if (order.cartRef) events.push(outboxEvent("cart.clear", { cartId: order.cartRef }, meta("cart.clear")));
  if (order.userId) {
    events.push(
      outboxEvent(
        "notify.user",
        { userId: order.userId, type: "order", title: `Order ${order.orderNumber} confirmed`, body: "Thank you. Your order is in our production schedule.", href: `/account/orders/${order.id}` },
        meta("notify.confirmed"),
      ),
    );
  }
  return events;
}

// ─────────────────────────────── Status changes ───────────────────────────────

async function lockOrder(tx: Tx, orderId: string) {
  await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${orderId}::uuid FOR UPDATE`;
  const order = await tx.order.findUnique({ where: { id: orderId }, include: { delivery: true } });
  if (!order) throw errors.notFound("That order");
  return order;
}

export type TransitionInput = {
  orderId: string;
  to: OrderStatusValue;
  actor: Actor;
  note?: string;
  /** The version the member of staff was looking at. A mismatch means someone else changed the order. */
  expectedVersion?: number;
  /** Required from a manager when moving an order with a balance out of the kitchen. */
  balanceOverrideReason?: string;
  /** Whether the actor may override the balance guard. */
  canOverrideBalance?: boolean;
};

/** Moves an order to a new status on behalf of staff, recording who and why. */
export async function transitionOrder(input: TransitionInput): Promise<OrderView> {
  if (!isOrderId(input.orderId)) throw errors.notFound("That order");
  await prisma.$transaction(async (tx) => {
    const order = await lockOrder(tx, input.orderId);
    if (input.expectedVersion !== undefined && order.version !== input.expectedVersion) {
      throw errors.conflict("This order was changed by someone else. Reload the page to see the latest version.");
    }
    if (input.to === "CANCELLED") throw new AppError("validation", "Use the cancel action to cancel an order.");

    const check = checkStaffTransition(order, input.to);
    if (!check.ok) throw new AppError("invalid_transition", check.reason);
    let overrideNote = "";
    if (check.needsBalanceOverride) {
      const reason = input.balanceOverrideReason?.trim();
      if (!input.canOverrideBalance || !reason) {
        throw new AppError("balance_outstanding", "This order still has a balance to pay. A manager can release it with a reason.", { details: { balance: balanceDue(order) } });
      }
      overrideNote = `Released with a balance outstanding: ${reason}`;
    }

    const now = new Date();
    await tx.order.update({
      where: { id: order.id },
      data: { status: input.to, version: { increment: 1 }, ...(input.to === "COMPLETED" ? { completedAt: now } : {}) },
    });
    if (order.delivery) {
      if (input.to === "OUT_FOR_DELIVERY") await tx.delivery.update({ where: { orderId: order.id }, data: { status: "DISPATCHED", dispatchedAt: now } });
      if (input.to === "READY_FOR_PICKUP") await tx.delivery.update({ where: { orderId: order.id }, data: { status: "SCHEDULED" } });
      if (input.to === "COMPLETED") await tx.delivery.update({ where: { orderId: order.id }, data: { status: "COMPLETED", completedAt: now } });
    }
    await tx.orderEvent.create({
      data: { orderId: order.id, kind: "STATUS_CHANGE", fromStatus: order.status, toStatus: input.to, actorType: input.actor.type, actorId: input.actor.id, actorName: input.actor.name, note: input.note?.trim() || null },
    });
    if (overrideNote) {
      await tx.orderEvent.create({ data: { orderId: order.id, kind: "NOTE", actorType: input.actor.type, actorId: input.actor.id, actorName: input.actor.name, note: overrideNote, visibleToCustomer: false } });
    }

    const meta = (key: string) => ({ aggregateType: "order", aggregateId: order.id, dedupeKey: `${key}:${order.id}:${input.to}` });
    const events: OutboxEventInput[] = [
      outboxEvent("order.email", { orderId: order.id, template: "order-status", extra: { status: input.to } }, meta("order.email.status")),
    ];
    if (order.userId) {
      events.push(
        outboxEvent(
          "notify.user",
          { userId: order.userId, type: "order", title: `Order ${order.orderNumber}: ${label(input.to)}`, body: sentence(customerMessage(input.to, order.fulfilmentMethod)), href: `/account/orders/${order.id}` },
          meta("notify.status"),
        ),
      );
    }
    if (input.to === "COMPLETED" && order.userId) {
      const settings = await getSettings("notifications");
      events.push(
        outboxEvent(
          "review.request",
          { orderId: order.id },
          { aggregateType: "order", aggregateId: order.id, dedupeKey: `review.request:${order.id}`, notBefore: new Date(now.getTime() + settings.reviewRequestDelayDays * 86_400_000) },
        ),
      );
    }
    await enqueue(tx, events);
  });
  return (await getOrderForStaff(input.orderId))!;
}

function sentence(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export type CancelInput = { orderId: string; actor: Actor; reason: string; expectedVersion?: number; restock?: boolean };

/**
 * Cancels an order. Unpaid orders release their stock and coupon. For paid orders the stock was
 * already sold: it returns to the shelf only when `restock` is set. Refunds are a separate,
 * explicit step (modules/payments).
 */
export async function cancelOrder(input: CancelInput): Promise<OrderView> {
  if (!isOrderId(input.orderId)) throw errors.notFound("That order");
  const reason = input.reason.trim().slice(0, 400);
  if (!reason) throw errors.invalid("Give a reason for cancelling.", { reason: ["Give a reason for cancelling."] });

  await prisma.$transaction(async (tx) => {
    const order = await lockOrder(tx, input.orderId);
    if (input.expectedVersion !== undefined && order.version !== input.expectedVersion) {
      throw errors.conflict("This order was changed by someone else. Reload the page to see the latest version.");
    }
    if (order.status === "CANCELLED") return;
    if (order.status === "COMPLETED" || order.status === "EXPIRED") {
      throw new AppError("invalid_transition", `An order that is ${label(order.status).toLowerCase()} cannot be cancelled.`);
    }
    const wasUnpaid = order.status === "PENDING_PAYMENT";
    const now = new Date();
    await tx.order.update({ where: { id: order.id }, data: { status: "CANCELLED", cancelledAt: now, cancelReason: reason, version: { increment: 1 } } });
    await tx.orderEvent.create({
      data: { orderId: order.id, kind: "STATUS_CHANGE", fromStatus: order.status, toStatus: "CANCELLED", actorType: input.actor.type, actorId: input.actor.id, actorName: input.actor.name, note: reason },
    });
    // A pickup has no delivery to fail: its record keeps the status it had.
    if (order.delivery && order.delivery.method === "DELIVERY") await tx.delivery.update({ where: { orderId: order.id }, data: { status: "FAILED" } });

    const snapshot = (order.pricingSnapshot ?? {}) as Partial<PricingSnapshot>;
    const meta = (key: string) => ({ aggregateType: "order", aggregateId: order.id, dedupeKey: `${key}:${order.id}` });
    const events: OutboxEventInput[] = [];
    if (wasUnpaid) {
      await releaseRedemption(tx, order.id);
      await tx.payment.updateMany({ where: { orderId: order.id, status: { in: ["INITIATED", "PENDING"] } }, data: { status: "EXPIRED", failureReason: "Order cancelled" } });
      if (snapshot.stockHold) events.push(outboxEvent("stock.release", { checkoutKey: order.idempotencyKey }, meta("stock.release")));
    } else if (snapshot.stockHold && input.restock) {
      events.push(outboxEvent("stock.restock", { checkoutKey: order.idempotencyKey }, meta("stock.restock")));
    }
    const paid = order.amountPaid - order.amountRefunded;
    events.push(
      outboxEvent(
        "order.email",
        { orderId: order.id, template: "order-cancelled", extra: { reason, refundNote: paid > 0 ? "We will be in touch about your refund." : "" } },
        meta("order.email.cancelled"),
      ),
    );
    if (order.userId) {
      events.push(outboxEvent("notify.user", { userId: order.userId, type: "order", title: `Order ${order.orderNumber} cancelled`, body: reason, href: `/account/orders/${order.id}` }, meta("notify.cancelled")));
    }
    await enqueue(tx, events);
  });
  return (await getOrderForStaff(input.orderId))!;
}

/** Staff edit of when, where and by whom an order is fulfilled. Priced items never change (ARCHITECTURE §10.3). */
export async function updateFulfilment(input: FulfilmentUpdateInput, actor: Actor): Promise<OrderView> {
  const data = fulfilmentUpdateSchema.parse(input);
  if (!isDateKey(data.scheduledDate)) throw errors.invalid("Choose a valid date.", { scheduledDate: ["Choose a valid date."] });
  if ((data.slotStart === null) !== (data.slotEnd === null) || (data.slotStart !== null && data.slotEnd !== null && data.slotEnd <= data.slotStart)) {
    throw errors.invalid("Choose a valid time window.", { slotEnd: ["The window must end after it starts."] });
  }
  const recipientPhone = data.recipientPhone ? normalisePhone(data.recipientPhone) : null;
  if (data.recipientPhone && !recipientPhone) throw errors.invalid("Check the recipient's phone number.", { recipientPhone: ["Enter a valid phone number."] });
  const riderPhone = data.riderPhone ? normalisePhone(data.riderPhone) : null;
  if (data.riderPhone && !riderPhone) throw errors.invalid("Check the rider's phone number.", { riderPhone: ["Enter a valid phone number."] });

  await prisma.$transaction(async (tx) => {
    const order = await lockOrder(tx, data.orderId);
    if (order.version !== data.expectedVersion) throw errors.conflict("This order was changed by someone else. Reload the page to see the latest version.");
    if (["COMPLETED", "CANCELLED", "EXPIRED"].includes(order.status)) throw new AppError("invalid_transition", "This order is closed and can no longer be changed.");

    const changes: string[] = [];
    const previousDate = dbDateToDateKey(order.scheduledDate);
    if (previousDate !== data.scheduledDate || order.slotStart !== data.slotStart || order.slotEnd !== data.slotEnd) {
      const window = data.slotStart !== null && data.slotEnd !== null ? `, ${formatSlot(data.slotStart, data.slotEnd)}` : "";
      changes.push(`Rescheduled to ${formatDateKey(data.scheduledDate)}${window}`);
    }
    if (order.delivery && order.fulfilmentMethod === "DELIVERY" && (order.delivery.line1 ?? "") !== data.line1) changes.push("Delivery address updated");
    if (order.delivery && (order.delivery.riderName ?? "") !== data.riderName && data.riderName) changes.push(`Rider assigned: ${data.riderName}`);

    await tx.order.update({
      where: { id: order.id },
      data: {
        scheduledDate: dateKeyToDbDate(data.scheduledDate),
        slotStart: data.slotStart,
        slotEnd: data.slotEnd,
        scheduledFor: instantOf(data.scheduledDate, data.slotStart ?? 0),
        version: { increment: 1 },
      },
    });
    if (order.delivery) {
      await tx.delivery.update({
        where: { orderId: order.id },
        data: {
          scheduledDate: dateKeyToDbDate(data.scheduledDate),
          slotStart: data.slotStart,
          slotEnd: data.slotEnd,
          riderName: data.riderName || null,
          riderPhone,
          note: data.note || null,
          ...(order.fulfilmentMethod === "DELIVERY"
            ? {
                recipientName: data.recipientName || order.delivery.recipientName,
                recipientPhone: recipientPhone ?? order.delivery.recipientPhone,
                line1: data.line1 || order.delivery.line1,
                line2: data.line2 || null,
                city: data.city || order.delivery.city,
                state: data.state || null,
                landmark: data.landmark || null,
                instructions: data.instructions || null,
              }
            : {}),
        },
      });
    }
    await tx.orderEvent.create({
      data: {
        orderId: order.id,
        kind: "FULFILMENT_UPDATE",
        actorType: actor.type,
        actorId: actor.id,
        actorName: actor.name,
        note: changes.length ? changes.join(". ") : "Fulfilment details updated",
        // Customers see a reschedule; internal edits such as rider assignment stay internal.
        visibleToCustomer: changes.some((change) => change.startsWith("Rescheduled")),
      },
    });
  });
  return (await getOrderForStaff(data.orderId))!;
}

export async function addOrderNote(orderId: string, text: string, actor: Actor, visibleToCustomer = false): Promise<void> {
  if (!isOrderId(orderId)) throw errors.notFound("That order");
  const note = text.trim().slice(0, 1000);
  if (!note) throw errors.invalid("Write a note first.");
  const exists = await prisma.order.findUnique({ where: { id: orderId }, select: { id: true } });
  if (!exists) throw errors.notFound("That order");
  await prisma.orderEvent.create({ data: { orderId, kind: "NOTE", actorType: actor.type, actorId: actor.id, actorName: actor.name, note, visibleToCustomer } });
}

// ─────────────────────────────── Expiry ───────────────────────────────

/**
 * Closes orders whose payment window has passed with nothing received, freeing their stock,
 * slot and coupon (ARCHITECTURE §10.8). Callers should re-verify pending payments first so an
 * order is never expired while its payment is in flight.
 */
export async function expireUnpaidOrders(now: Date = new Date(), limit = 50): Promise<string[]> {
  const candidates = await prisma.order.findMany({
    where: { status: "PENDING_PAYMENT", amountPaid: 0, expiresAt: { lt: now } },
    select: { id: true },
    orderBy: { expiresAt: "asc" },
    take: limit,
  });
  const expired: string[] = [];
  for (const candidate of candidates) {
    try {
      const done = await prisma.$transaction(async (tx) => {
        const order = await lockOrder(tx, candidate.id);
        if (order.status !== "PENDING_PAYMENT" || order.amountPaid > 0 || !order.expiresAt || order.expiresAt >= now) return false;
        await tx.order.update({ where: { id: order.id }, data: { status: "EXPIRED", version: { increment: 1 } } });
        await tx.orderEvent.create({ data: { orderId: order.id, kind: "STATUS_CHANGE", fromStatus: "PENDING_PAYMENT", toStatus: "EXPIRED", actorType: "SYSTEM", note: "Payment was not received in time." } });
        await tx.payment.updateMany({ where: { orderId: order.id, status: { in: ["INITIATED", "PENDING"] } }, data: { status: "EXPIRED", failureReason: "Payment window elapsed" } });
        await releaseRedemption(tx, order.id);
        const snapshot = (order.pricingSnapshot ?? {}) as Partial<PricingSnapshot>;
        const meta = (key: string) => ({ aggregateType: "order", aggregateId: order.id, dedupeKey: `${key}:${order.id}` });
        const events: OutboxEventInput[] = [outboxEvent("order.email", { orderId: order.id, template: "order-expired" }, meta("order.email.expired"))];
        if (snapshot.stockHold) events.push(outboxEvent("stock.release", { checkoutKey: order.idempotencyKey }, meta("stock.release")));
        await enqueue(tx, events);
        return true;
      });
      if (done) expired.push(candidate.id);
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError)) throw error;
    }
  }
  return expired;
}

// ─────────────────────────────── Accounts ───────────────────────────────

/**
 * Attaches earlier guest orders to an account. Only call when the account's email is verified
 * (ARCHITECTURE §12.3): otherwise anyone could register someone else's address and read their orders.
 */
export async function linkGuestOrdersToUser(userId: string, verifiedEmail: string): Promise<number> {
  const result = await prisma.order.updateMany({ where: { userId: null, customerEmail: { equals: verifiedEmail, mode: "insensitive" } }, data: { userId } });
  return result.count;
}

export type CustomerOrderStats = { orderCount: number; lifetimeSpend: number; lastOrderAt: Date | null };

/** Paid orders and net spend for one account. */
export async function getCustomerOrderStats(userId: string): Promise<CustomerOrderStats> {
  const aggregate = await prisma.order.aggregate({
    where: { userId, amountPaid: { gt: 0 } },
    _count: { _all: true },
    _sum: { amountPaid: true, amountRefunded: true },
    _max: { placedAt: true },
  });
  return {
    orderCount: aggregate._count._all,
    lifetimeSpend: (aggregate._sum.amountPaid ?? 0) - (aggregate._sum.amountRefunded ?? 0),
    lastOrderAt: aggregate._max.placedAt,
  };
}

/** When an order's money changes, its payment status is recomputed from the totals. */
export async function refreshPaymentStatus(tx: Tx, orderId: string): Promise<void> {
  const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, select: { total: true, amountPaid: true, amountRefunded: true } });
  await tx.order.update({ where: { id: orderId }, data: { paymentStatus: derivePaymentStatus(order.total, order.amountPaid, order.amountRefunded) } });
}

/** "24 Dec 2026, 3:45 PM" in business time, for emails. */
export function expiryLabel(expiresAt: Date | null): string {
  return expiresAt ? formatInstant(expiresAt) : "";
}
