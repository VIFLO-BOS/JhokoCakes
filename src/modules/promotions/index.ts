import "server-only";
import type { Coupon } from "@prisma/client";
import { formatMoney } from "@/lib/money";
import { AppError, errors } from "@/lib/result";
import { isUniqueViolation, prisma, type Tx } from "@/server/db/prisma";
import { discountFor } from "@/modules/pricing/engine";
import { couponInputSchema, couponScopeSchema, couponState, type CouponInput, type CouponRecord, type CouponScope } from "@/modules/promotions/types";

export * from "@/modules/promotions/types";

/**
 * Coupons (ARCHITECTURE §7.4, risk 11). Evaluation is a pure function so the cart, the checkout
 * transaction and tests all apply exactly the same rules. Usage is counted under a row lock.
 */

export function toCouponRecord(row: Coupon): CouponRecord {
  const scope = couponScopeSchema.safeParse(row.scope ?? {});
  return {
    id: row.id,
    code: row.code,
    description: row.description ?? "",
    campaign: row.campaign ?? "",
    type: row.type,
    value: row.value,
    maxDiscount: row.maxDiscount,
    minSubtotal: row.minSubtotal,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    usageLimit: row.usageLimit,
    perCustomerLimit: row.perCustomerLimit,
    usedCount: row.usedCount,
    scope: scope.success ? scope.data : { categoryIds: [], productIds: [] },
    isActive: row.isActive,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function normaliseCode(code: string): string {
  return code.trim().toUpperCase().slice(0, 30);
}

export async function findCoupon(code: string, client: Tx | typeof prisma = prisma): Promise<CouponRecord | null> {
  const normalised = normaliseCode(code);
  if (!/^[A-Z0-9_-]{3,30}$/.test(normalised)) return null;
  const row = await client.coupon.findUnique({ where: { code: normalised } });
  return row ? toCouponRecord(row) : null;
}

export type CouponLine = { lineTotal: number; productId: string; categoryId: string };

export type CouponEvaluation =
  | { ok: true; discount: number; freeDelivery: boolean; eligible: boolean[] }
  | { ok: false; problem: string };

function inScope(scope: CouponScope, line: CouponLine): boolean {
  if (scope.categoryIds.length === 0 && scope.productIds.length === 0) return true;
  return scope.productIds.includes(line.productId) || scope.categoryIds.includes(line.categoryId);
}

/**
 * Does this coupon apply to these lines right now, and for how much?
 * `customerUses` is how many times this customer has already used it (reserved or confirmed).
 */
export function evaluateCoupon(coupon: CouponRecord, lines: CouponLine[], context: { now: Date; customerUses: number }): CouponEvaluation {
  const state = couponState(coupon, context.now);
  if (state === "inactive") return { ok: false, problem: "This code is not active." };
  if (state === "scheduled") return { ok: false, problem: "This code is not valid yet." };
  if (state === "expired") return { ok: false, problem: "This code has expired." };
  if (state === "exhausted") return { ok: false, problem: "This code has reached its usage limit." };
  if (coupon.perCustomerLimit !== null && context.customerUses >= coupon.perCustomerLimit) {
    return { ok: false, problem: coupon.perCustomerLimit === 1 ? "You have already used this code." : "You have used this code the maximum number of times." };
  }

  const eligible = lines.map((line) => inScope(coupon.scope, line));
  const subtotal = lines.reduce((total, line) => total + line.lineTotal, 0);
  const eligibleSubtotal = lines.reduce((total, line, index) => total + (eligible[index] ? line.lineTotal : 0), 0);

  if (eligibleSubtotal <= 0) return { ok: false, problem: "This code does not apply to the items in your cart." };
  if (subtotal < coupon.minSubtotal) return { ok: false, problem: `Spend ${formatMoney(coupon.minSubtotal)} or more to use this code.` };

  if (coupon.type === "FREE_DELIVERY") return { ok: true, discount: 0, freeDelivery: true, eligible };
  const discount = discountFor({ type: coupon.type, value: coupon.value, maxDiscount: coupon.maxDiscount }, eligibleSubtotal);
  if (discount <= 0) return { ok: false, problem: "This code does not reduce your total." };
  return { ok: true, discount, freeDelivery: false, eligible };
}

/** How many times a customer has used a coupon, by account or, for guests, by email. */
export async function countCustomerUses(couponId: string, identity: { userId: string | null; email: string | null }, client: Tx | typeof prisma = prisma): Promise<number> {
  const or: { userId?: string; email?: string }[] = [];
  if (identity.userId) or.push({ userId: identity.userId });
  if (identity.email) or.push({ email: identity.email.toLowerCase() });
  if (or.length === 0) return 0;
  return client.couponRedemption.count({ where: { couponId, status: { in: ["RESERVED", "CONFIRMED"] }, OR: or } });
}

/**
 * Inside the order-creation transaction, step 1: locks the coupon row and re-checks every rule
 * against current data. Anyone else trying to use the same coupon waits until this transaction ends.
 * Throws an AppError the customer can read if the coupon no longer applies.
 */
export async function lockAndEvaluateCoupon(
  tx: Tx,
  code: string,
  lines: CouponLine[],
  context: { now: Date; userId: string | null; email: string },
): Promise<{ coupon: CouponRecord; discount: number; freeDelivery: boolean; eligible: boolean[] }> {
  const normalised = normaliseCode(code);
  const locked = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "coupons" WHERE "code" = ${normalised} FOR UPDATE`;
  if (locked.length === 0) throw new AppError("coupon_invalid", "That promo code is not valid.");
  const row = await tx.coupon.findUniqueOrThrow({ where: { code: normalised } });
  const coupon = toCouponRecord(row);
  const customerUses = await countCustomerUses(coupon.id, { userId: context.userId, email: context.email }, tx);
  const evaluation = evaluateCoupon(coupon, lines, { now: context.now, customerUses });
  if (!evaluation.ok) throw new AppError("coupon_invalid", evaluation.problem);
  return { coupon, discount: evaluation.discount, freeDelivery: evaluation.freeDelivery, eligible: evaluation.eligible };
}

/** Step 2, once the order row exists: counts the use and records it against the order. */
export async function recordRedemption(tx: Tx, input: { couponId: string; orderId: string; userId: string | null; email: string; amount: number }): Promise<void> {
  await tx.coupon.update({ where: { id: input.couponId }, data: { usedCount: { increment: 1 } } });
  await tx.couponRedemption.create({
    data: { couponId: input.couponId, orderId: input.orderId, userId: input.userId, email: input.email.toLowerCase(), amount: input.amount, status: "RESERVED" },
  });
}

/** Marks an order's coupon use as final once the order is paid. Safe to repeat. */
export async function confirmRedemption(tx: Tx, orderId: string): Promise<void> {
  await tx.couponRedemption.updateMany({ where: { orderId, status: "RESERVED" }, data: { status: "CONFIRMED" } });
}

/** Gives a coupon use back when its order expires or is cancelled before payment. Safe to repeat. */
export async function releaseRedemption(tx: Tx, orderId: string): Promise<void> {
  const redemption = await tx.couponRedemption.findUnique({ where: { orderId } });
  if (!redemption || redemption.status !== "RESERVED") return;
  const changed = await tx.couponRedemption.updateMany({ where: { id: redemption.id, status: "RESERVED" }, data: { status: "RELEASED" } });
  if (changed.count === 1) {
    await tx.$executeRaw`UPDATE "coupons" SET "usedCount" = GREATEST("usedCount" - 1, 0) WHERE "id" = ${redemption.couponId}::uuid`;
  }
}

// ─────────────────────────────── Staff ───────────────────────────────

export async function listCoupons(): Promise<CouponRecord[]> {
  const rows = await prisma.coupon.findMany({ orderBy: [{ isActive: "desc" }, { createdAt: "desc" }] });
  return rows.map(toCouponRecord);
}

export async function getCoupon(id: string): Promise<CouponRecord | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const row = await prisma.coupon.findUnique({ where: { id } });
  return row ? toCouponRecord(row) : null;
}

export type CouponUsage = { orderId: string; orderNumber: string; email: string; amount: number; status: string; createdAt: Date };

export async function listCouponUsage(couponId: string, limit = 50): Promise<CouponUsage[]> {
  const rows = await prisma.couponRedemption.findMany({
    where: { couponId },
    orderBy: { createdAt: "desc" },
    take: limit,
    include: { order: { select: { orderNumber: true } } },
  });
  return rows.map((row) => ({ orderId: row.orderId, orderNumber: row.order.orderNumber, email: row.email, amount: row.amount, status: row.status, createdAt: row.createdAt }));
}

function toData(input: CouponInput) {
  return {
    code: input.code,
    description: input.description || null,
    campaign: input.campaign || null,
    type: input.type,
    value: input.type === "FREE_DELIVERY" ? 0 : input.value,
    maxDiscount: input.type === "PERCENT" ? input.maxDiscount : null,
    minSubtotal: input.minSubtotal,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    usageLimit: input.usageLimit,
    perCustomerLimit: input.perCustomerLimit,
    scope: input.scope,
    isActive: input.isActive,
  };
}

export async function createCoupon(input: CouponInput, createdById: string): Promise<CouponRecord> {
  const data = couponInputSchema.parse(input);
  try {
    return toCouponRecord(await prisma.coupon.create({ data: { ...toData(data), createdById } }));
  } catch (error) {
    if (isUniqueViolation(error)) throw errors.invalid("That code is already in use.", { code: ["That code is already in use."] });
    throw error;
  }
}

export async function updateCoupon(id: string, input: CouponInput): Promise<CouponRecord> {
  const data = couponInputSchema.parse(input);
  const existing = await prisma.coupon.findUnique({ where: { id } });
  if (!existing) throw errors.notFound("That coupon");
  // The code is what customers were given and what past orders recorded: it cannot change once used.
  if (existing.usedCount > 0 && existing.code !== data.code) {
    throw errors.invalid("This code has been used and cannot be renamed.", { code: ["This code has been used and cannot be renamed."] });
  }
  try {
    return toCouponRecord(await prisma.coupon.update({ where: { id }, data: toData(data) }));
  } catch (error) {
    if (isUniqueViolation(error)) throw errors.invalid("That code is already in use.", { code: ["That code is already in use."] });
    throw error;
  }
}

export async function setCouponActive(id: string, isActive: boolean): Promise<void> {
  await prisma.coupon.update({ where: { id }, data: { isActive } });
}

/** Deletes a coupon that has never been used. Used coupons are deactivated instead, to keep order history intact. */
export async function deleteCoupon(id: string): Promise<void> {
  const uses = await prisma.couponRedemption.count({ where: { couponId: id } });
  if (uses > 0) throw errors.conflict("This coupon has been used, so it cannot be deleted. Deactivate it instead.");
  await prisma.coupon.delete({ where: { id } });
}
