import { randomUUID } from "node:crypto";
import type { Prisma as PrismaTypes } from "@prisma/client";
import { addDays, dateKeyAt, dateKeyToDbDate, instantOf } from "@/lib/dates";
import { closeMongo, col } from "@/server/db/mongo";
import { prisma } from "@/server/db/prisma";
import { env } from "@/server/env";
import { makeReference } from "@/server/request";
import { drainOutbox } from "@/server/outbox/dispatch";
import { transitionOrder, type Actor, type PricingSnapshot } from "@/modules/orders";
import { applyVerifiedResult, recordManualPayment } from "@/modules/payments";

/**
 * Development only: adds a handful of TEST orders for the demo customer so the staff dashboard
 * has something real to work on (ARCHITECTURE §10). Orders are written in the same shape
 * `placeOrder` writes; money goes through the real payment functions.
 *
 *   node scripts/run.mjs dev-orders           add the test orders
 *   node scripts/run.mjs dev-orders --reset   remove earlier test orders first
 *
 * Every order's checkout key starts with "dev-orders:" and every customer name with "Test",
 * so they are easy to find and remove. Stock is never held, and the sales-count event is
 * skipped so test data does not change the storefront's bestseller ranking.
 */

const KEY_PREFIX = "dev-orders:";
const DAY = 86_400_000;

type ProductLine = { productRef: string; slug: string; name: string; type: string; categoryName: string; image: PrismaTypes.InputJsonValue | undefined; variantRef: string; variantLabel: string; sku: string | null; price: number; leadTimeHours: number };

async function loadProducts(): Promise<ProductLine[]> {
  const docs = await (await col("products")).find({ status: "published" }).sort({ position: 1 }).limit(8).toArray();
  const lines: ProductLine[] = [];
  for (const doc of docs) {
    const variant = doc.variants.find((candidate) => candidate.isActive && candidate.isDefault) ?? doc.variants.find((candidate) => candidate.isActive);
    if (!variant) continue;
    const image = doc.images[0];
    lines.push({
      productRef: doc._id.toHexString(),
      slug: doc.slug,
      name: doc.name,
      type: doc.type,
      categoryName: doc.categoryName,
      image: image ? ({ provider: image.provider, publicId: image.publicId, width: image.width, height: image.height, alt: image.alt } as PrismaTypes.InputJsonValue) : undefined,
      variantRef: variant.id,
      variantLabel: variant.label,
      sku: variant.sku || null,
      price: variant.price,
      leadTimeHours: doc.availability.leadTimeHours,
    });
  }
  if (lines.length < 3) throw new Error("Run `pnpm seed` first: at least three published products are needed.");
  return lines;
}

type Spec = {
  label: string;
  method: "DELIVERY" | "PICKUP";
  /** Days before now that the order was placed. */
  placedDaysAgo: number;
  /** Days after the placement date it is scheduled for. */
  scheduledInDays: number;
  lines: { product: ProductLine; quantity: number }[];
  depositPercent?: number;
};

async function insertOrder(spec: Spec, customer: { id: string; name: string; email: string }): Promise<{ id: string; orderNumber: string; total: number }> {
  const now = new Date();
  const placedAt = new Date(now.getTime() - spec.placedDaysAgo * DAY);
  const scheduledDate = addDays(dateKeyAt(now), spec.scheduledInDays);
  const slotStart = 10 * 60;
  const slotEnd = 13 * 60;
  const deliveryFee = spec.method === "DELIVERY" ? 250_000 : 0;
  const lineTotals = spec.lines.map((line) => line.product.price * line.quantity);
  const subtotal = lineTotals.reduce((total, value) => total + value, 0);
  const total = subtotal + deliveryFee;
  const snapshot: PricingSnapshot = { engine: 1, taxMode: "off", taxRatePercent: 0, taxLabel: null, stockHold: false, deliveryFreeByThreshold: false, couponType: null };
  const id = randomUUID();
  const phone = "+2348031234567";
  const name = `Test ${customer.name}`;

  const order = await prisma.order.create({
    data: {
      id,
      orderNumber: makeReference("JC", dateKeyAt(placedAt)),
      userId: customer.id,
      source: "STOREFRONT",
      status: "PENDING_PAYMENT",
      paymentStatus: "UNPAID",
      fulfilmentMethod: spec.method,
      customerName: name,
      customerEmail: customer.email,
      customerPhone: phone,
      subtotal,
      discountTotal: 0,
      deliveryFee,
      taxTotal: 0,
      taxIncluded: 0,
      total,
      depositRequired: spec.depositPercent ? Math.round((total * spec.depositPercent) / 100) : null,
      scheduledDate: dateKeyToDbDate(scheduledDate),
      slotStart,
      slotEnd,
      slotLabel: "10:00 AM to 1:00 PM",
      scheduledFor: instantOf(scheduledDate, slotStart),
      notes: `Test order: ${spec.label}.`,
      pricingSnapshot: snapshot as unknown as PrismaTypes.InputJsonValue,
      idempotencyKey: `${KEY_PREFIX}${randomUUID()}`,
      trackingTokenHash: `order:${id}`,
      // Long enough that the expiry sweep leaves unpaid test orders alone while you work.
      expiresAt: new Date(now.getTime() + 3 * DAY),
      placedAt,
      createdAt: placedAt,
      items: {
        create: spec.lines.map((line, index) => ({
          position: index,
          productRef: line.product.productRef,
          productSlug: line.product.slug,
          name: line.product.name,
          productType: line.product.type,
          categoryName: line.product.categoryName,
          image: line.product.image,
          variantRef: line.product.variantRef,
          variantLabel: line.product.variantLabel,
          sku: line.product.sku,
          unitBasePrice: line.product.price,
          unitOptionsTotal: 0,
          unitPrice: line.product.price,
          quantity: line.quantity,
          lineTotal: lineTotals[index] ?? 0,
          discountAllocated: 0,
          leadTimeHours: line.product.leadTimeHours,
          snapshot: { shortDescription: "", categorySlug: "", allergens: [], ingredients: "", dietaryTags: [], storageNote: "", attributes: {}, productVersion: 1 },
        })),
      },
      delivery: {
        create:
          spec.method === "DELIVERY"
            ? { method: "DELIVERY", zoneName: "Test zone", fee: deliveryFee, recipientName: name, recipientPhone: phone, line1: "12 Test Avenue", city: "Ikeja", state: "Lagos", scheduledDate: dateKeyToDbDate(scheduledDate), slotStart, slotEnd }
            : { method: "PICKUP", fee: 0, recipientName: name, recipientPhone: phone, pickupLocationName: "Jhoko Cakes studio (test)", pickupAddress: "Test pickup address", scheduledDate: dateKeyToDbDate(scheduledDate), slotStart, slotEnd },
      },
      events: { create: [{ kind: "STATUS_CHANGE", toStatus: "PENDING_PAYMENT", actorType: "CUSTOMER", actorId: customer.id, actorName: name, note: "Order placed.", createdAt: placedAt }] },
    },
    select: { id: true, orderNumber: true, total: true },
  });
  return order;
}

/** Moves the payment and confirmation times back to when the test order was placed, so the overview chart has a spread of days. */
async function backdate(orderId: string, daysAgo: number): Promise<void> {
  if (daysAgo <= 0) return;
  const at = new Date(Date.now() - daysAgo * DAY + 60 * 60 * 1000);
  await prisma.payment.updateMany({ where: { orderId, status: "SUCCEEDED" }, data: { paidAt: at, createdAt: at } });
  await prisma.order.updateMany({ where: { id: orderId, confirmedAt: { not: null } }, data: { confirmedAt: at } });
  await prisma.orderEvent.updateMany({ where: { orderId, createdAt: { gt: at } }, data: { createdAt: at } });
}

async function reset(): Promise<void> {
  const orders = await prisma.order.findMany({ where: { idempotencyKey: { startsWith: KEY_PREFIX } }, select: { id: true } });
  const ids = orders.map((order) => order.id);
  if (ids.length === 0) {
    console.log("No earlier test orders to remove.");
    return;
  }
  const payments = await prisma.payment.findMany({ where: { orderId: { in: ids } }, select: { id: true, reference: true } });
  await prisma.$transaction([
    prisma.refund.deleteMany({ where: { orderId: { in: ids } } }),
    prisma.paymentEvent.deleteMany({ where: { OR: [{ paymentId: { in: payments.map((payment) => payment.id) } }, { reference: { in: payments.map((payment) => payment.reference) } }] } }),
    prisma.payment.deleteMany({ where: { orderId: { in: ids } } }),
    prisma.outboxEvent.deleteMany({ where: { aggregateId: { in: [...ids, ...payments.map((payment) => payment.id)] } } }),
    prisma.order.deleteMany({ where: { id: { in: ids } } }),
  ]);
  console.log(`Removed ${ids.length} earlier test orders.`);
}

export default async function main(args: string[]) {
  if (env.isProduction) throw new Error("dev-orders adds test data and never runs in production.");
  if (args.includes("--reset")) await reset();

  const customer = await prisma.user.findUnique({ where: { email: "customer@jhokocakes.test" }, select: { id: true, name: true, email: true } });
  const staff = await prisma.user.findUnique({ where: { email: "manager@jhokocakes.test" }, select: { id: true, name: true } });
  if (!customer || !staff) throw new Error("Run `pnpm seed` first: the demo customer and manager accounts are needed.");
  const actor: Actor = { type: "STAFF", id: staff.id, name: staff.name };
  const products = await loadProducts();
  const [a, b, c, d] = [products[0]!, products[1]!, products[2]!, products[3] ?? products[0]!];
  const created: string[] = [];

  // 1. Waiting for payment.
  const waiting = await insertOrder({ label: "awaiting payment", method: "PICKUP", placedDaysAgo: 0, scheduledInDays: 3, lines: [{ product: a, quantity: 1 }] }, customer);
  created.push(`${waiting.orderNumber}  awaiting payment`);

  // 2. Paid in cash at the counter: confirmed, ready to go into production.
  const cash = await insertOrder({ label: "paid in cash", method: "PICKUP", placedDaysAgo: 1, scheduledInDays: 2, lines: [{ product: b, quantity: 2 }] }, customer);
  await recordManualPayment({ orderId: cash.id, amount: cash.total, method: "cash", note: "Test: paid in cash at the studio." }, actor);
  await backdate(cash.id, 1);
  created.push(`${cash.orderNumber}  confirmed, paid in cash`);

  // 3. Delivery paid by transfer: for the CONFIRMED → IN_PRODUCTION → OUT_FOR_DELIVERY → COMPLETED walk-through.
  const transfer = await insertOrder({ label: "delivery paid by transfer", method: "DELIVERY", placedDaysAgo: 3, scheduledInDays: 4, lines: [{ product: a, quantity: 1 }, { product: c, quantity: 1 }] }, customer);
  await recordManualPayment({ orderId: transfer.id, amount: transfer.total, method: "bank_transfer", note: "Test: bank transfer seen on the statement." }, actor);
  await backdate(transfer.id, 3);
  created.push(`${transfer.orderNumber}  confirmed delivery, paid by transfer`);

  // 4. Deposit paid, balance outstanding: the balance guard stops it leaving the kitchen.
  const deposit = await insertOrder({ label: "deposit paid", method: "DELIVERY", placedDaysAgo: 5, scheduledInDays: 6, lines: [{ product: d, quantity: 2 }], depositPercent: 50 }, customer);
  const depositAmount = Math.round(deposit.total / 2);
  await recordManualPayment({ orderId: deposit.id, amount: depositAmount, method: "pos", note: "Test: half paid as a deposit by POS." }, actor);
  await backdate(deposit.id, 5);
  await transitionOrder({ orderId: deposit.id, to: "IN_PRODUCTION", actor, note: "Test: started early." });
  created.push(`${deposit.orderNumber}  in production, balance outstanding`);

  // 5. Underpaid online: the payment is held for review and the order stays unconfirmed.
  const review = await insertOrder({ label: "underpaid online", method: "PICKUP", placedDaysAgo: 0, scheduledInDays: 5, lines: [{ product: c, quantity: 1 }] }, customer);
  const reference = `${review.orderNumber}-P1-test${Math.floor(Math.random() * 9000 + 1000)}`;
  await prisma.payment.create({ data: { orderId: review.id, provider: "PAYSTACK", purpose: "FULL", reference, amount: review.total, status: "PENDING", attempt: 1 } });
  await applyVerifiedResult(reference, {
    status: "success",
    amount: Math.max(100, review.total - 500_000),
    currency: "NGN",
    providerTransactionId: `test-${randomUUID()}`,
    channel: "bank_transfer",
    fees: 7_500,
    paidAt: new Date(),
    cardBrand: null,
    cardLast4: null,
    bank: "Test Bank",
    message: "Test: underpaid transfer",
  });
  created.push(`${review.orderNumber}  payment needs review (underpaid)`);

  // 6. Paid, to be cancelled with a refund from the dashboard.
  const toCancel = await insertOrder({ label: "paid, to cancel", method: "PICKUP", placedDaysAgo: 2, scheduledInDays: 3, lines: [{ product: b, quantity: 1 }] }, customer);
  await recordManualPayment({ orderId: toCancel.id, amount: toCancel.total, method: "cash", note: "Test: paid in cash; customer later asked to cancel." }, actor);
  await backdate(toCancel.id, 2);
  created.push(`${toCancel.orderNumber}  confirmed, for the cancel-and-refund check`);

  // 7. Completed last week.
  const done = await insertOrder({ label: "completed", method: "PICKUP", placedDaysAgo: 7, scheduledInDays: -5, lines: [{ product: a, quantity: 1 }, { product: b, quantity: 3 }] }, customer);
  await recordManualPayment({ orderId: done.id, amount: done.total, method: "bank_transfer", note: "Test: paid by transfer." }, actor);
  for (const to of ["IN_PRODUCTION", "READY_FOR_PICKUP", "COMPLETED"] as const) await transitionOrder({ orderId: done.id, to, actor });
  await backdate(done.id, 7);
  await prisma.order.update({ where: { id: done.id }, data: { completedAt: new Date(Date.now() - 5 * DAY) } });
  created.push(`${done.orderNumber}  completed`);

  // Test sales must not move the storefront's bestseller ranking; the rest (emails to the demo inbox, notifications) runs as normal.
  const ids = [waiting, cash, transfer, deposit, review, toCancel, done].map((order) => order.id);
  await prisma.outboxEvent.updateMany({ where: { type: "stats.sale_recorded", aggregateId: { in: ids }, status: "PENDING" }, data: { status: "DONE", processedAt: new Date(), lastError: "Skipped: test order" } });
  const drained = await drainOutbox({ limit: 100 });

  console.log("Test orders added for customer@jhokocakes.test:\n");
  for (const line of created) console.log(`  ${line}`);
  console.log(`\nOutbox: ${drained.done} delivered, ${drained.retried} to retry, ${drained.failed} failed.`);
  await closeMongo();
  await prisma.$disconnect();
}
