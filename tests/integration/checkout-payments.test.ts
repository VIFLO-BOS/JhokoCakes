import { createHmac, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { col, toObjectId } from "@/server/db/mongo";
import { prisma } from "@/server/db/prisma";
import { drainAggregate, drainOutbox } from "@/server/outbox/dispatch";
import { AppError } from "@/lib/result";
import { addToCart, applyCoupon, getCartView, mergeItems } from "@/modules/cart";
import type { CartItem } from "@/modules/cart/types";
import { createCategory, createProduct, getProductById, setVariantStock, type Product } from "@/modules/catalog";
import { getCheckoutOptions, placeOrder, type PlaceOrderResult } from "@/modules/checkout";
import { expireUnpaidOrders, getOrderForStaff } from "@/modules/orders";
import { handlePaystackWebhook, recheckPendingRefunds, requestRefund, startPayment, verifyPayment } from "@/modules/payments";
import { saveTimeSlot, savePickupLocation } from "@/modules/scheduling";
import { createSimulator, type Simulator } from "../../scripts/paystack-simulator";
import { visitor, type Visitor } from "../support/visitor";

/**
 * The purchase path end to end, against real databases and the Paystack simulator
 * (ARCHITECTURE §8, §10, §21). Tests in this file build on each other's data deliberately.
 */

const SECRET = process.env.PAYSTACK_SECRET_KEY!;
let sim: Simulator;
let cake: Product;
let drink: Product;
let pickupId: string;

const staff = { type: "STAFF" as const, id: null, name: "Test manager" };

function signedWebhook(reference: string) {
  const transaction = sim.transactions.get(reference)!;
  const body = JSON.stringify({ event: "charge.success", data: { id: transaction.id, status: "success", reference, amount: transaction.paidAmount, currency: "NGN", channel: transaction.channel } });
  return { body, signature: createHmac("sha512", SECRET).update(body).digest("hex") };
}

async function latestPayment(orderId: string) {
  return prisma.payment.findFirstOrThrow({ where: { orderId }, orderBy: { createdAt: "desc" } });
}

/** Adds items as this visitor and checks out for pickup in the first open window. */
async function checkout(who: Visitor, items: { product: Product; quantity?: number; selections?: { groupId: string; choiceIds?: string[]; text?: string }[] }[], options: { key?: string; slot?: { date: string; start: number; end: number } } = {}): Promise<PlaceOrderResult> {
  return who.run(async () => {
    for (const item of items) {
      await addToCart({ productId: item.product.id, variantId: item.product.variants.find((entry) => entry.isDefault)!.id, selections: item.selections ?? [], quantity: item.quantity ?? 1, note: "" });
    }
    let slot = options.slot;
    if (!slot) {
      const available = await getCheckoutOptions({ method: "PICKUP", zoneId: null, date: null });
      const open = available.slots.find((entry) => entry.available);
      if (!available.date || !open) throw new Error("No pickup window available for the test order");
      slot = { date: available.date, start: open.start, end: open.end };
    }
    return placeOrder({
      checkoutKey: options.key ?? randomUUID(),
      name: "Test Customer",
      email: `buyer-${randomUUID().slice(0, 8)}@example.test`,
      phone: "0803 123 4567",
      method: "PICKUP",
      zoneId: null,
      address: null,
      saveAddress: false,
      pickupLocationId: pickupId,
      date: slot.date,
      slotStart: slot.start,
      slotEnd: slot.end,
      notes: "",
      acceptTerms: true,
    });
  });
}

beforeAll(async () => {
  sim = await createSimulator({ port: 4011, secretKey: SECRET, webhookUrl: "http://127.0.0.1:9/unused", refundDelayMs: 150 });
  const category = await createCategory({ name: "Cakes", slug: "cakes", description: "", defaultProductType: "cake", glyph: "cake", image: null, isActive: true, seoTitle: "", seoDescription: "" });
  const base = { slug: "", tagline: "", shortDescription: "", description: "", images: [], badges: { bestseller: false, isNew: false, featured: false, limited: false }, fulfilment: { pickup: true, delivery: true, excludedZoneIds: [] }, ingredients: [], allergens: [], dietaryTags: [], storageNote: "", relatedProductIds: [], boughtTogetherIds: [], quoteOnly: false, tags: [], seoTitle: "", seoDescription: "" };
  cake = await createProduct(
    {
      ...base,
      name: "Integration cake",
      type: "cake",
      categoryId: category.id,
      variants: [{ id: "v8", label: "8 inch", sku: "", price: 3_400_000, attributes: {}, stock: 0, isDefault: true, isActive: true }],
      optionGroups: [{ id: "flavour", key: "flavour", label: "Flavour", helpText: "", kind: "single", required: true, priceDelta: 0, appliesToVariantIds: [], choices: [{ id: "rv", label: "Red velvet", priceMode: "flat", priceDelta: 150_000, isDefault: true, isActive: true }] }],
      availability: { mode: "made_to_order", lowStockThreshold: 5, leadTimeHours: 48, sameDayEligible: false, minQty: 1, maxQty: 10, qtyStep: 1, availableFrom: null, availableUntil: null },
    },
    { status: "published" },
  );
  drink = await createProduct(
    {
      ...base,
      name: "Integration zobo",
      type: "drink",
      categoryId: category.id,
      variants: [{ id: "b500", label: "500 ml", sku: "", price: 180_000, attributes: {}, stock: 10, isDefault: true, isActive: true }],
      optionGroups: [],
      availability: { mode: "stocked", lowStockThreshold: 2, leadTimeHours: 48, sameDayEligible: false, minQty: 1, maxQty: 20, qtyStep: 1, availableFrom: null, availableUntil: null },
    },
    { status: "published" },
  );
  pickupId = (await savePickupLocation(null, { name: "Kitchen", address: "1 Test Street", instructions: "", isActive: true })).id;
});

afterAll(async () => {
  await sim.close();
});

describe("placing an order", () => {
  let first: PlaceOrderResult;
  const key = randomUUID();
  const ada = visitor();

  it("prices on the server, snapshots everything, and opens the payment page", async () => {
    first = await checkout(ada, [{ product: cake, quantity: 2, selections: [{ groupId: "flavour", choiceIds: ["rv"] }] }], { key });
    expect(first.next.kind).toBe("redirect");
    if (first.next.kind === "redirect") expect(first.next.url).toContain("localhost:4011/pay/");

    const order = await prisma.order.findUniqueOrThrow({ where: { id: first.orderId }, include: { items: { include: { customisations: true } }, payments: true, events: true } });
    expect(order.status).toBe("PENDING_PAYMENT");
    expect(order.subtotal).toBe((3_400_000 + 150_000) * 2);
    expect(order.total).toBe(order.subtotal);
    expect(order.items[0]).toMatchObject({ name: "Integration cake", unitBasePrice: 3_400_000, unitOptionsTotal: 150_000, quantity: 2 });
    expect(order.items[0]?.customisations[0]).toMatchObject({ groupLabel: "Flavour", choiceLabel: "Red velvet", priceDelta: 150_000 });
    expect(order.payments).toHaveLength(1);
    expect(order.payments[0]).toMatchObject({ status: "PENDING", amount: order.total, provider: "PAYSTACK" });
  });

  it("returns the same order when the same checkout is submitted again", async () => {
    const before = await prisma.order.count();
    const again = await ada.run(() =>
      placeOrder({ checkoutKey: key, name: "Test Customer", email: "x@example.test", phone: "08031234567", method: "PICKUP", zoneId: null, address: null, saveAddress: false, pickupLocationId: pickupId, date: "2027-01-05", slotStart: 540, slotEnd: 1080, notes: "", acceptTerms: true }),
    );
    expect(again.orderId).toBe(first.orderId);
    expect(await prisma.order.count()).toBe(before);
  });

  it("ignores any price the browser tries to send", async () => {
    const eve = visitor();
    const view = await eve.run(() => addToCart({ productId: cake.id, variantId: "v8", selections: [{ groupId: "flavour", choiceIds: ["rv"] }], quantity: 1, note: "", price: 1, unitPrice: 1 } as never));
    expect(view.totals.subtotal).toBe(3_550_000);
  });

  it("confirms on a verified webhook, and five deliveries of it change nothing more", async () => {
    const payment = await latestPayment(first.orderId);
    await sim.complete(payment.reference, "success", { sendWebhook: false });
    const { body, signature } = signedWebhook(payment.reference);

    const responses = await Promise.all(Array.from({ length: 5 }, () => handlePaystackWebhook(body, signature)));
    expect(responses.every((response) => response.status === 200)).toBe(true);

    const order = await prisma.order.findUniqueOrThrow({ where: { id: first.orderId }, include: { payments: true } });
    expect(order).toMatchObject({ status: "CONFIRMED", paymentStatus: "PAID", amountPaid: order.total });
    expect(order.payments.filter((entry) => entry.status === "SUCCEEDED")).toHaveLength(1);
    // One record of the delivery, plus one of the verification it prompted. Not five of each.
    expect(await prisma.paymentEvent.count({ where: { source: "WEBHOOK", reference: payment.reference, eventType: "charge.success" } })).toBe(1);
    expect(await prisma.paymentEvent.count({ where: { source: "WEBHOOK", reference: payment.reference, eventType: "verify.success" } })).toBe(1);

    // The return page verifying again is equally harmless.
    expect((await verifyPayment(payment.reference)).outcome).toBe("already_final");

    await drainOutbox({ limit: 100 });
    const emails = await prisma.emailLog.findMany({ where: { relatedId: first.orderId } });
    expect(emails.map((email) => email.template)).toContain("order-confirmed");
    // The cart that produced the order is now empty.
    expect((await ada.run(() => getCartView())).lines).toHaveLength(0);
  });

  it("rejects a webhook with a bad signature", async () => {
    const payment = await latestPayment(first.orderId);
    const { body } = signedWebhook(payment.reference);
    expect((await handlePaystackWebhook(body, "f".repeat(128))).status).toBe(401);
  });

  it("still shows the order correctly after its product is deleted", async () => {
    const before = await getOrderForStaff(first.orderId);
    const temporary = await createProduct({ ...cake, name: "Deleted later", slug: "", categoryId: cake.categoryId, images: [] }, { status: "published" });
    const shopper = visitor();
    const result = await checkout(shopper, [{ product: temporary, selections: [{ groupId: "flavour", choiceIds: ["rv"] }] }]);
    await (await col("products")).deleteOne({ _id: toObjectId(temporary.id)! });
    const after = await getOrderForStaff(result.orderId);
    expect(after?.items[0]).toMatchObject({ name: "Deleted later", unitPrice: 3_550_000, lineTotal: 3_550_000 });
    expect(after?.total).toBe(3_550_000);
    expect(before?.items[0]?.name).toBe("Integration cake");
  });
});

describe("payments that are not straightforward", () => {
  it("holds an underpayment for review and does not confirm the order", async () => {
    const result = await checkout(visitor(), [{ product: cake, selections: [{ groupId: "flavour", choiceIds: ["rv"] }] }]);
    const payment = await latestPayment(result.orderId);
    await sim.complete(payment.reference, "underpay", { sendWebhook: false });
    expect((await verifyPayment(payment.reference)).outcome).toBe("needs_review");
    const order = await prisma.order.findUniqueOrThrow({ where: { id: result.orderId } });
    expect(order).toMatchObject({ status: "PENDING_PAYMENT", amountPaid: 0 });
    expect((await latestPayment(result.orderId)).status).toBe("NEEDS_REVIEW");

    // The staff alert is filed under the order, which is what every payment path drains.
    await drainAggregate(result.orderId);
    const alert = await prisma.outboxEvent.findUniqueOrThrow({ where: { dedupeKey: `staff.payment_review:${payment.id}` } });
    expect(alert).toMatchObject({ aggregateType: "order", aggregateId: result.orderId, status: "DONE" });
    expect(alert.payload).toMatchObject({ relatedType: "payment", relatedId: payment.id });
  });

  it("confirms an overpayment and flags the excess for refund", async () => {
    const result = await checkout(visitor(), [{ product: cake, selections: [{ groupId: "flavour", choiceIds: ["rv"] }] }]);
    const payment = await latestPayment(result.orderId);
    await sim.complete(payment.reference, "overpay", { sendWebhook: false });
    expect((await verifyPayment(payment.reference)).outcome).toBe("succeeded");
    const updated = await latestPayment(result.orderId);
    expect(updated.refundDue).toBe(50_000);
    expect((await prisma.order.findUniqueOrThrow({ where: { id: result.orderId } })).status).toBe("CONFIRMED");
  });

  it("lets the customer try again after a declined payment", async () => {
    const result = await checkout(visitor(), [{ product: cake, selections: [{ groupId: "flavour", choiceIds: ["rv"] }] }]);
    const first = await latestPayment(result.orderId);
    await sim.complete(first.reference, "fail", { sendWebhook: false });
    expect((await verifyPayment(first.reference)).outcome).toBe("failed");

    const retry = await startPayment(result.orderId);
    expect(retry.kind).toBe("redirect");
    if (retry.kind !== "redirect") return;
    expect(retry.reference).not.toBe(first.reference);
    await sim.complete(retry.reference, "success", { sendWebhook: false });
    await verifyPayment(retry.reference);
    const order = await prisma.order.findUniqueOrThrow({ where: { id: result.orderId }, include: { payments: true } });
    expect(order.status).toBe("CONFIRMED");
    expect(order.payments.map((payment) => payment.status).sort()).toEqual(["FAILED", "SUCCEEDED"]);
  });

  it("reopens an expired order when a late payment arrives and it can still be made", async () => {
    const result = await checkout(visitor(), [{ product: cake, selections: [{ groupId: "flavour", choiceIds: ["rv"] }] }]);
    await prisma.order.update({ where: { id: result.orderId }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect(await expireUnpaidOrders()).toContain(result.orderId);
    expect((await prisma.order.findUniqueOrThrow({ where: { id: result.orderId } })).status).toBe("EXPIRED");

    const payment = await latestPayment(result.orderId);
    await sim.complete(payment.reference, "success", { sendWebhook: false });
    await verifyPayment(payment.reference);
    expect((await prisma.order.findUniqueOrThrow({ where: { id: result.orderId } })).status).toBe("CONFIRMED");
  });

  it("refunds part of a payment, settles it, and refuses to refund more than was received", async () => {
    const result = await checkout(visitor(), [{ product: cake, selections: [{ groupId: "flavour", choiceIds: ["rv"] }] }]);
    const payment = await latestPayment(result.orderId);
    await sim.complete(payment.reference, "success", { sendWebhook: false });
    await verifyPayment(payment.reference);

    await requestRefund({ paymentId: payment.id, amount: 1_000_000, reason: "Smaller cake delivered", idempotencyKey: randomUUID() }, staff);
    await expect(requestRefund({ paymentId: payment.id, amount: 3_000_000, reason: "Too much", idempotencyKey: randomUUID() }, staff)).rejects.toBeInstanceOf(AppError);

    await drainOutbox({ aggregateId: result.orderId, limit: 50 });
    await new Promise((resolve) => setTimeout(resolve, 400));
    await recheckPendingRefunds(0);

    const order = await prisma.order.findUniqueOrThrow({ where: { id: result.orderId }, include: { refunds: true } });
    expect(order.refunds[0]?.status).toBe("PROCESSED");
    expect(order).toMatchObject({ amountRefunded: 1_000_000, paymentStatus: "PARTIALLY_REFUNDED" });
  });

  it("sends the alert a failed refund queues within the same drain", async () => {
    const result = await checkout(visitor(), [{ product: cake, selections: [{ groupId: "flavour", choiceIds: ["rv"] }] }]);
    const payment = await latestPayment(result.orderId);
    await sim.complete(payment.reference, "success", { sendWebhook: false });
    await verifyPayment(payment.reference);
    // The provider no longer knows the payment (as after a simulator restart), so the refund fails for good.
    sim.reset();
    await requestRefund({ paymentId: payment.id, amount: 1_000_000, reason: "Wrong flavour", idempotencyKey: randomUUID() }, staff);

    await drainAggregate(result.orderId);

    const refund = await prisma.refund.findFirstOrThrow({ where: { orderId: result.orderId } });
    expect(refund.status).toBe("FAILED");
    const alert = await prisma.outboxEvent.findUniqueOrThrow({ where: { dedupeKey: `staff.refund_failed:${refund.id}` } });
    expect(alert.status).toBe("DONE");
  });
});

describe("races for the last of something", () => {
  it("sells the last unit of stock exactly once, and gives it back when the order expires unpaid", async () => {
    await setVariantStock(drink.id, "b500", 1);
    const outcomes = await Promise.allSettled([checkout(visitor(), [{ product: drink }]), checkout(visitor(), [{ product: drink }])]);
    const won = outcomes.filter((outcome) => outcome.status === "fulfilled");
    const lost = outcomes.filter((outcome) => outcome.status === "rejected");
    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(1);
    expect(((lost[0] as PromiseRejectedResult).reason as AppError).code).toBe("out_of_stock");
    expect((await getProductById(drink.id))?.variants[0]?.stock).toBe(0);

    const winner = (won[0] as PromiseFulfilledResult<PlaceOrderResult>).value;
    await prisma.order.update({ where: { id: winner.orderId }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await expireUnpaidOrders();
    await drainOutbox({ aggregateId: winner.orderId, limit: 50 });
    expect((await getProductById(drink.id))?.variants[0]?.stock).toBe(1);
  });

  it("lets a coupon with one use left be used once", async () => {
    await prisma.coupon.create({ data: { code: "ONCEONLY", type: "FIXED", value: 100_000, usageLimit: 1, isActive: true } });
    const [a, b] = [visitor(), visitor()];
    for (const who of [a, b]) {
      await who.run(async () => {
        await addToCart({ productId: cake.id, variantId: "v8", selections: [{ groupId: "flavour", choiceIds: ["rv"] }], quantity: 1, note: "" });
        await applyCoupon("onceonly");
      });
    }
    const outcomes = await Promise.allSettled([checkout(a, []), checkout(b, [])]);
    expect(outcomes.filter((outcome) => outcome.status === "fulfilled")).toHaveLength(1);
    const lost = outcomes.find((outcome) => outcome.status === "rejected") as PromiseRejectedResult;
    expect((lost.reason as AppError).code).toBe("coupon_invalid");
    expect((await prisma.coupon.findUniqueOrThrow({ where: { code: "ONCEONLY" } })).usedCount).toBe(1);
  });

  it("gives the last place in a time window to one customer only", async () => {
    // One pickup window a day with room for a single order.
    for (const day of [0, 1, 2, 3, 4, 5, 6]) await saveTimeSlot(null, { method: "PICKUP", dayOfWeek: day, start: 600, end: 720, capacity: 1, isActive: true });
    const probe = visitor();
    const options = await probe.run(async () => {
      await addToCart({ productId: cake.id, variantId: "v8", selections: [{ groupId: "flavour", choiceIds: ["rv"] }], quantity: 1, note: "" });
      return getCheckoutOptions({ method: "PICKUP", zoneId: null, date: null });
    });
    const slot = { date: options.date!, start: 600, end: 720 };
    const item = [{ product: cake, selections: [{ groupId: "flavour", choiceIds: ["rv"] }] }];
    const outcomes = await Promise.allSettled([checkout(visitor(), item, { slot }), checkout(visitor(), item, { slot })]);
    expect(outcomes.filter((outcome) => outcome.status === "fulfilled")).toHaveLength(1);
    expect(((outcomes.find((outcome) => outcome.status === "rejected") as PromiseRejectedResult).reason as AppError).code).toBe("slot_unavailable");
  });
});

describe("cart merging", () => {
  it("adds quantities of identical configurations and keeps everything else", () => {
    const item = (id: string, productId: string, quantity: number, choiceIds: string[]): CartItem => ({ id, productId, variantId: "v", selections: [{ groupId: "g", choiceIds }], quantity, note: "", addedAt: new Date() });
    const merged = mergeItems([item("a", "p1", 2, ["x"])], [item("b", "p1", 9, ["x"]), item("c", "p1", 1, ["y"])], new Map([["p1", 10]]));
    expect(merged.map((entry) => [entry.id, entry.quantity])).toEqual([
      ["a", 10],
      ["c", 1],
    ]);
  });
});
