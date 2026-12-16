import "server-only";
import { randomUUID } from "node:crypto";
import type { Prisma as PrismaTypes } from "@prisma/client";
import { dateKeyAt, dateKeyToDbDate, instantOf, isDateKey } from "@/lib/dates";
import { MAX_AMOUNT_KOBO, formatMoney } from "@/lib/money";
import { normalisePhone } from "@/lib/phone";
import { AppError, errors } from "@/lib/result";
import { advisoryLock, isUniqueViolation, prisma } from "@/server/db/prisma";
import { logger } from "@/server/logger";
import { claimUploads } from "@/server/media";
import { drainAfterResponse } from "@/server/outbox/dispatch";
import { enqueue, outboxEvent, type OutboxEventInput } from "@/server/outbox/enqueue";
import { makeReference } from "@/server/request";
import { getResolvedCart, resolveCart, type ResolvedCart } from "@/modules/cart";
import { saveAddress } from "@/modules/customers";
import { attachHoldToOrder, holdStock, releaseHold, type HoldLine } from "@/modules/inventory/stock-holds";
import { confirmationEvents, confirmationPath, payPath, type PricingSnapshot } from "@/modules/orders";
import { getProvider, recordPaymentNotRequired, startPayment } from "@/modules/payments";
import { computeTotals } from "@/modules/pricing/engine";
import { lockAndEvaluateCoupon, recordRedemption } from "@/modules/promotions";
import {
  availability as computeAvailability,
  countSlotBookings,
  getDeliveryZone,
  getPickupLocation,
  getScheduleConfig,
  listPickupLocations,
  quoteDelivery,
  slotLockKey,
  slotsForDate,
  validateChoice,
  type DeliveryQuote,
  type QuoteLine,
  type ScheduleRequest,
} from "@/modules/scheduling";
import { getSettingsFresh } from "@/modules/settings";
import { checkoutInputSchema, scheduleQuerySchema, type CheckoutInput, type CheckoutOptions, type PlaceOrderResult, type ScheduleQuery } from "@/modules/checkout/types";

export * from "@/modules/checkout/types";

/**
 * Checkout (ARCHITECTURE §10.1, §10.2): turns a cart into an order.
 *
 * Order of operations for anything that spans both databases:
 *   hold stock in MongoDB → commit the order in PostgreSQL → finish through the outbox.
 * Every amount is computed here from live data. Nothing the browser sends is used as a price.
 */

function quoteLines(resolved: ResolvedCart): QuoteLine[] {
  return resolved.purchasable.map((line) => ({
    id: line.item.id,
    name: line.product.name,
    lineTotal: line.result.line.lineTotal,
    allowsPickup: line.product.fulfilment.pickup,
    allowsDelivery: line.product.fulfilment.delivery,
    excludedZoneIds: line.product.fulfilment.excludedZoneIds,
  }));
}

function scheduleRequest(resolved: ResolvedCart, method: "DELIVERY" | "PICKUP", zone: Awaited<ReturnType<typeof getDeliveryZone>>, now: Date): ScheduleRequest {
  return {
    now,
    method,
    leadTimeHours: resolved.purchasable.reduce((longest, line) => Math.max(longest, line.product.availability.leadTimeHours), 0),
    allSameDayEligible: resolved.purchasable.length > 0 && resolved.purchasable.every((line) => line.product.availability.sameDayEligible),
    zone: method === "DELIVERY" ? zone : null,
  };
}

async function quoteFor(resolved: ResolvedCart, method: "DELIVERY" | "PICKUP", zoneId: string | null): Promise<{ quote: DeliveryQuote; zone: Awaited<ReturnType<typeof getDeliveryZone>> }> {
  const zone = method === "DELIVERY" ? await getDeliveryZone(zoneId) : null;
  const pickupAvailable = method === "PICKUP" ? (await listPickupLocations({ activeOnly: true })).length > 0 : undefined;
  const discounted = resolved.view.totals.subtotal - resolved.view.totals.discountTotal;
  const quote = quoteDelivery(method, zone, quoteLines(resolved), discounted, { freeDeliveryCoupon: resolved.couponEvaluation?.ok ? resolved.couponEvaluation.freeDelivery : false, pickupAvailable });
  return { quote, zone };
}

/** The fee, dates and time windows for one fulfilment choice. Drives the checkout form. */
export async function getCheckoutOptions(query: ScheduleQuery): Promise<CheckoutOptions> {
  const data = scheduleQuerySchema.parse(query);
  const now = new Date();
  const base = await getResolvedCart({ now });
  const { quote, zone } = await quoteFor(base, data.method, data.zoneId);
  const feeKnown = data.method === "PICKUP" || quote.zoneId !== null;
  const priced = base.cart ? await resolveCart(base.cart, { now, identity: base.identity, deliveryFee: feeKnown ? quote.fee : null }) : base;

  const config = await getScheduleConfig();
  const request = scheduleRequest(base, data.method, zone, now);
  const availability = computeAvailability(request, config);
  const date = data.date && isDateKey(data.date) ? data.date : availability.earliestDate;
  const slots = date ? slotsForDate(date, request, config, await countSlotBookings(date, data.method)) : [];
  return { cart: priced.view, quote, availability, date, slots };
}

type Existing = { id: string; orderNumber: string; status: string; total: number };

async function nextStepFor(order: Existing): Promise<PlaceOrderResult> {
  const base = { orderId: order.id, orderNumber: order.orderNumber };
  if (order.status !== "PENDING_PAYMENT") return { ...base, next: { kind: "confirmed", path: confirmationPath(order) } };
  try {
    const started = await startPayment(order.id);
    if (started.kind === "nothing_due") return { ...base, next: { kind: "confirmed", path: confirmationPath(order) } };
    return { ...base, next: { kind: "redirect", url: started.url } };
  } catch (error) {
    const message = error instanceof AppError ? error.message : "We could not open the payment page. Your order is saved; please try paying again.";
    if (!(error instanceof AppError)) logger.error("checkout.start_payment_failed", { orderId: order.id, error });
    return { ...base, next: { kind: "pay", path: payPath(order), message } };
  }
}

/**
 * Places an order from the current visitor's cart.
 * Throws AppError with a customer-readable message when anything no longer holds
 * (an item sold out, the slot filled, a coupon expired); nothing is charged in that case.
 */
export async function placeOrder(input: CheckoutInput): Promise<PlaceOrderResult> {
  const data = checkoutInputSchema.parse(input);
  const now = new Date();

  // 1. A repeated submission returns the order that already exists.
  const already = await prisma.order.findUnique({ where: { idempotencyKey: data.checkoutKey }, select: { id: true, orderNumber: true, status: true, total: true } });
  if (already) return nextStepFor(already);

  // 2. Contact details.
  const phone = normalisePhone(data.phone);
  if (!phone) throw errors.invalid("Please check your phone number.", { phone: ["Enter a valid phone number, for example 0803 123 4567."] });
  const email = data.email.trim().toLowerCase();
  let recipientPhone = phone;
  if (data.method === "DELIVERY" && data.address?.recipientPhone) {
    const parsed = normalisePhone(data.address.recipientPhone);
    if (!parsed) throw errors.invalid("Please check the recipient's phone number.", { "address.recipientPhone": ["Enter a valid phone number."] });
    recipientPhone = parsed;
  }
  if (!isDateKey(data.date)) throw errors.invalid("Choose a date.", { date: ["Choose a date."] });

  // 3. The cart, re-validated and re-priced against the live catalogue.
  const resolved = await getResolvedCart({ now });
  const identity = { userId: resolved.identity.userId, email };
  if (!resolved.cart || resolved.purchasable.length === 0) throw new AppError("cart_empty", "Your cart is empty.");
  if (resolved.view.hasIssues) throw new AppError("cart_invalid", "Some items in your cart need attention before you can check out.");
  if (!getProvider() && resolved.view.totals.subtotal > 0) {
    throw new AppError("payment_unavailable", "Online payment is not set up yet, so orders cannot be placed here at the moment. Please contact us to order.");
  }

  // 4. Fulfilment: fresh configuration, not the cached copy.
  const [config, taxSettings] = await Promise.all([getScheduleConfig({ fresh: true }), getSettingsFresh("tax")]);
  const zone = data.method === "DELIVERY" ? await getDeliveryZone(data.zoneId) : null;
  const pickup = data.method === "PICKUP" ? await getPickupLocation(data.pickupLocationId) : null;
  if (data.method === "PICKUP" && (!pickup || !pickup.isActive)) throw errors.invalid("Choose where to collect your order.", { pickupLocationId: ["That pickup location is not available."] });
  if (data.method === "DELIVERY" && !zone) throw errors.invalid("Choose your delivery area.", { zoneId: ["That delivery area is not available."] });

  const request = scheduleRequest(resolved, data.method, zone, now);
  const lines = resolved.purchasable;
  const couponLines = lines.map((line) => ({ lineTotal: line.result.line.lineTotal, productId: line.product.id, categoryId: line.product.categoryId }));

  // 5. Set stock aside (MongoDB). Lines of the same variant are combined.
  const holdMap = new Map<string, HoldLine>();
  for (const line of lines) {
    if (line.product.availability.mode !== "stocked") continue;
    const key = `${line.product.id}:${line.item.variantId}`;
    const current = holdMap.get(key);
    holdMap.set(key, { productId: line.product.id, variantId: line.item.variantId, quantity: (current?.quantity ?? 0) + line.item.quantity });
  }
  const holdLines = [...holdMap.values()];
  const expiresAt = new Date(now.getTime() + config.prep.orderExpiryMinutes * 60_000);
  if (holdLines.length > 0) {
    const held = await holdStock(data.checkoutKey, holdLines, new Date(now.getTime() + 15 * 60_000));
    if (!held.ok) {
      const short = lines.find((line) => line.product.id === held.productId && line.item.variantId === held.variantId);
      throw new AppError("out_of_stock", held.available > 0 ? `Only ${held.available} of ${short?.product.name ?? "an item"} left in stock. Please update your cart.` : `${short?.product.name ?? "An item"} has just sold out. Please update your cart.`, {
        details: { lineId: short?.item.id },
      });
    }
  }

  // 6. Commit the order (PostgreSQL), retrying only on an order-number clash.
  let created: { id: string; orderNumber: string; status: string; total: number } | null = null;
  try {
    for (let attempt = 0; attempt < 4 && !created; attempt += 1) {
      const orderId = randomUUID();
      const orderNumber = makeReference("JC", dateKeyAt(now));
      try {
        created = await prisma.$transaction(
          async (tx) => {
            // Slot: one at a time per window, then count.
            await advisoryLock(tx, slotLockKey(data.date, data.method, data.slotStart, data.slotEnd));
            const bookings = await countSlotBookings(data.date, data.method, tx);
            const choice = validateChoice(data.date, data.slotStart, data.slotEnd, request, config, bookings.get(`${data.slotStart}-${data.slotEnd}`) ?? 0);
            if (!choice.ok) throw new AppError("slot_unavailable", choice.message);

            // Coupon: lock the row and re-check every rule.
            let discount = 0;
            let freeDelivery = false;
            let eligible = lines.map(() => false);
            let couponId: string | null = null;
            let couponCode: string | null = null;
            let couponType: string | null = null;
            if (resolved.cart?.couponCode) {
              const applied = await lockAndEvaluateCoupon(tx, resolved.cart.couponCode, couponLines, { now, userId: identity.userId, email });
              discount = applied.discount;
              freeDelivery = applied.freeDelivery;
              eligible = applied.eligible;
              couponId = applied.coupon.id;
              couponCode = applied.coupon.code;
              couponType = applied.coupon.type;
            }

            // Delivery fee and restrictions, on the discounted subtotal.
            const subtotal = lines.reduce((total, line) => total + line.result.line.lineTotal, 0);
            const quote = quoteDelivery(data.method, zone, quoteLines(resolved), subtotal - discount, { freeDeliveryCoupon: freeDelivery, pickupAvailable: data.method === "PICKUP" ? true : undefined });
            if (quote.problems.length > 0) throw new AppError("fulfilment_invalid", quote.problems[0]!.message, { details: { problems: quote.problems } });

            const totals = computeTotals({ lineTotals: lines.map((line) => line.result.line.lineTotal), discountEligible: eligible, discount, deliveryFee: quote.fee, tax: taxSettings });
            if (totals.total > MAX_AMOUNT_KOBO) throw new AppError("amount_too_large", "This order is too large to place online. Please contact us.");
            const minimum = getProvider()?.minimumAmount ?? 0;
            if (totals.total > 0 && totals.total < minimum) {
              throw new AppError("amount_too_small", `After discounts this order comes to ${formatMoney(totals.total)}, which is below the minimum that can be paid online. Add an item or remove the promo code.`);
            }

            const snapshot: PricingSnapshot = {
              engine: 1,
              taxMode: taxSettings.mode,
              taxRatePercent: taxSettings.ratePercent,
              taxLabel: totals.taxLabel,
              stockHold: holdLines.length > 0,
              deliveryFreeByThreshold: quote.freeByThreshold,
              couponType,
            };
            const zeroTotal = totals.total === 0;

            const order = await tx.order.create({
              data: {
                id: orderId,
                orderNumber,
                userId: identity.userId,
                source: "STOREFRONT",
                status: zeroTotal ? "CONFIRMED" : "PENDING_PAYMENT",
                paymentStatus: zeroTotal ? "PAID" : "UNPAID",
                fulfilmentMethod: data.method,
                customerName: data.name,
                customerEmail: email,
                customerPhone: phone,
                subtotal: totals.subtotal,
                discountTotal: totals.discountTotal,
                deliveryFee: quote.fee,
                taxTotal: totals.taxTotal,
                taxIncluded: totals.taxIncluded,
                total: totals.total,
                couponCode,
                scheduledDate: dateKeyToDbDate(data.date),
                slotStart: data.slotStart,
                slotEnd: data.slotEnd,
                slotLabel: choice.slotLabel,
                scheduledFor: instantOf(data.date, data.slotStart),
                notes: data.notes || null,
                pricingSnapshot: snapshot as unknown as PrismaTypes.InputJsonValue,
                idempotencyKey: data.checkoutKey,
                // The token itself is derived from the server secret; this hash only enforces uniqueness.
                trackingTokenHash: `order:${orderId}`,
                cartRef: resolved.cart!.id,
                expiresAt: zeroTotal ? null : expiresAt,
                placedAt: now,
                confirmedAt: zeroTotal ? now : null,
                items: {
                  create: lines.map((line, index) => ({
                    position: index,
                    productRef: line.product.id,
                    productSlug: line.product.slug,
                    name: line.product.name,
                    productType: line.product.type,
                    categoryName: line.product.categoryName,
                    image: line.product.images[0] ? ({ provider: line.product.images[0].provider, publicId: line.product.images[0].publicId, width: line.product.images[0].width, height: line.product.images[0].height, alt: line.product.images[0].alt } as PrismaTypes.InputJsonValue) : undefined,
                    variantRef: line.result.line.variant.id,
                    variantLabel: line.result.line.variant.label,
                    sku: line.result.line.variant.sku || null,
                    unitBasePrice: line.result.line.unitBasePrice,
                    unitOptionsTotal: line.result.line.unitOptionsTotal,
                    unitPrice: line.result.line.unitPrice,
                    quantity: line.item.quantity,
                    lineTotal: line.result.line.lineTotal,
                    discountAllocated: totals.lineDiscounts[index] ?? 0,
                    leadTimeHours: line.product.availability.leadTimeHours,
                    note: line.item.note || null,
                    snapshot: {
                      shortDescription: line.product.shortDescription,
                      categorySlug: line.product.categorySlug,
                      allergens: line.product.allergens,
                      ingredients: line.product.ingredients,
                      dietaryTags: line.product.dietaryTags,
                      storageNote: line.product.storageNote,
                      attributes: line.result.line.variant.attributes,
                      productVersion: line.product.version,
                    } as PrismaTypes.InputJsonValue,
                    customisations: {
                      create: line.result.line.selections.map((selection, position) => ({
                        position,
                        groupKey: selection.groupKey,
                        groupLabel: selection.groupLabel,
                        kind: selection.kind,
                        choiceLabel: selection.choiceLabels.length ? selection.choiceLabels.join(", ") : null,
                        textValue: selection.text ?? (selection.number !== undefined ? String(selection.number) : null),
                        priceDelta: selection.priceDelta,
                        assets: selection.assets?.length ? (selection.assets as PrismaTypes.InputJsonValue) : undefined,
                      })),
                    },
                  })),
                },
                delivery: {
                  create:
                    data.method === "DELIVERY"
                      ? {
                          method: "DELIVERY",
                          zoneRef: zone!.id,
                          zoneName: zone!.name,
                          fee: quote.fee,
                          recipientName: data.address!.recipientName || data.name,
                          recipientPhone,
                          line1: data.address!.line1,
                          line2: data.address!.line2 || null,
                          city: data.address!.city,
                          state: data.address!.state || null,
                          landmark: data.address!.landmark || null,
                          instructions: data.address!.instructions || null,
                          scheduledDate: dateKeyToDbDate(data.date),
                          slotStart: data.slotStart,
                          slotEnd: data.slotEnd,
                        }
                      : {
                          method: "PICKUP",
                          fee: 0,
                          recipientName: data.name,
                          recipientPhone: phone,
                          pickupLocationRef: pickup!.id,
                          pickupLocationName: pickup!.name,
                          pickupAddress: pickup!.address,
                          scheduledDate: dateKeyToDbDate(data.date),
                          slotStart: data.slotStart,
                          slotEnd: data.slotEnd,
                        },
                },
                events: {
                  create: [
                    { kind: "STATUS_CHANGE", toStatus: "PENDING_PAYMENT", actorType: "CUSTOMER", actorId: identity.userId, actorName: data.name, note: "Order placed." },
                    ...(zeroTotal ? [{ kind: "STATUS_CHANGE" as const, fromStatus: "PENDING_PAYMENT" as const, toStatus: "CONFIRMED" as const, actorType: "SYSTEM" as const, note: "Nothing to pay: confirmed." }] : []),
                  ],
                },
              },
              select: { id: true, orderNumber: true, status: true, total: true, userId: true, idempotencyKey: true, cartRef: true, pricingSnapshot: true, currency: true },
            });

            if (couponId) {
              await recordRedemption(tx, { couponId, orderId: order.id, userId: identity.userId, email, amount: totals.discountTotal });
              if (zeroTotal) await tx.couponRedemption.update({ where: { orderId: order.id }, data: { status: "CONFIRMED" } });
            }

            const events: OutboxEventInput[] = [];
            if (zeroTotal) {
              await recordPaymentNotRequired(tx, order);
              events.push(...confirmationEvents(order, { depositOnly: false }));
            } else {
              const reminderDelay = Math.min(20, Math.max(5, Math.floor(config.prep.orderExpiryMinutes / 2))) * 60_000;
              events.push(
                outboxEvent("order.payment_reminder", { orderId: order.id }, { aggregateType: "order", aggregateId: order.id, dedupeKey: `order.payment_reminder:${order.id}`, notBefore: new Date(now.getTime() + reminderDelay) }),
              );
            }
            await enqueue(tx, events);
            return { id: order.id, orderNumber: order.orderNumber, status: order.status, total: order.total };
          },
          { timeout: 20_000, maxWait: 8_000 },
        );
      } catch (error) {
        if (isUniqueViolation(error, "orderNumber")) continue;
        if (isUniqueViolation(error, "idempotencyKey")) {
          // Another request with the same key won the race: return its order.
          const winner = await prisma.order.findUnique({ where: { idempotencyKey: data.checkoutKey }, select: { id: true, orderNumber: true, status: true, total: true } });
          if (winner) return nextStepFor(winner);
        }
        throw error;
      }
    }
    if (!created) throw new AppError("server_error", "We could not create your order. Please try again.");
  } catch (error) {
    // Nothing was committed: give back any stock this attempt set aside.
    if (holdLines.length > 0) await releaseHold(data.checkoutKey).catch((releaseError) => logger.error("checkout.release_hold_failed", { error: releaseError }));
    throw error;
  }

  // 7. Tie the stock hold to the order for the length of its payment window.
  if (holdLines.length > 0) {
    await attachHoldToOrder(data.checkoutKey, created.id, created.status === "PENDING_PAYMENT" ? expiresAt : new Date(now.getTime() + 60_000)).catch((error) => logger.error("checkout.attach_hold_failed", { orderId: created!.id, error }));
  }

  // 8. The customer's reference photos now belong to the order: take them off the clean-up list
  //    (ARCHITECTURE §13.3). If this fails, the clean-up job finds the order and claims them itself.
  const photos = lines.flatMap((line) => line.result.line.selections.flatMap((selection) => (selection.assets ?? []).map((asset) => asset.publicId)));
  if (photos.length > 0) await claimUploads(photos).catch((error) => logger.error("checkout.claim_uploads_failed", { orderId: created!.id, error }));

  // 9. Conveniences that must never fail the order.
  if (identity.userId && data.saveAddress && data.method === "DELIVERY" && data.address) {
    await saveAddress(identity.userId, null, { label: "Home", ...data.address, recipientName: data.address.recipientName || data.name, recipientPhone, zoneId: zone?.id ?? null, isDefault: false }).catch((error) =>
      logger.warn("checkout.save_address_failed", { error }),
    );
  }

  drainAfterResponse(created.id);
  logger.info("order.placed", { orderId: created.id, orderNumber: created.orderNumber, total: created.total, method: data.method });

  // 10. Payment.
  return nextStepFor(created);
}
