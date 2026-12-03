import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { amountDueNow, balanceDue, checkStaffTransition, derivePaymentStatus, nextStaffStatuses } from "@/modules/orders/state";
import { PaystackProvider } from "@/modules/payments/paystack";
import { evaluateCoupon } from "@/modules/promotions";
import { couponState, type CouponRecord } from "@/modules/promotions/types";
import { __test as cacheTest } from "@/server/cache";
import { __test as loggerTest } from "@/server/logger";

describe("order state machine", () => {
  const paid = { status: "CONFIRMED" as const, fulfilmentMethod: "DELIVERY" as const, total: 1_000_000, amountPaid: 1_000_000, amountRefunded: 0 };

  it("only offers moves that make sense for the fulfilment method", () => {
    expect(nextStaffStatuses(paid)).toEqual(["IN_PRODUCTION", "CANCELLED"]);
    expect(nextStaffStatuses({ ...paid, status: "IN_PRODUCTION" })).toEqual(["OUT_FOR_DELIVERY", "CANCELLED"]);
    expect(nextStaffStatuses({ ...paid, status: "IN_PRODUCTION", fulfilmentMethod: "PICKUP" })).toEqual(["READY_FOR_PICKUP", "CANCELLED"]);
    expect(nextStaffStatuses({ ...paid, status: "COMPLETED" })).toEqual([]);
  });

  it("refuses moves the system makes and moves that skip steps", () => {
    expect(checkStaffTransition({ ...paid, status: "PENDING_PAYMENT" }, "CONFIRMED").ok).toBe(false);
    expect(checkStaffTransition(paid, "COMPLETED").ok).toBe(false);
  });

  it("asks for a manager override before an order with a balance leaves the kitchen", () => {
    const deposit = { ...paid, status: "IN_PRODUCTION" as const, amountPaid: 500_000 };
    expect(checkStaffTransition(deposit, "OUT_FOR_DELIVERY")).toEqual({ ok: true, needsBalanceOverride: true });
    expect(checkStaffTransition({ ...deposit, amountPaid: 1_000_000 }, "OUT_FOR_DELIVERY")).toEqual({ ok: true, needsBalanceOverride: false });
  });

  it("derives payment status and what is owed from the money actually received", () => {
    expect(derivePaymentStatus(1_000, 0, 0)).toBe("UNPAID");
    expect(derivePaymentStatus(1_000, 500, 0)).toBe("PARTIALLY_PAID");
    expect(derivePaymentStatus(1_000, 1_000, 0)).toBe("PAID");
    expect(derivePaymentStatus(1_000, 1_000, 300)).toBe("PARTIALLY_REFUNDED");
    expect(derivePaymentStatus(1_000, 1_000, 1_000)).toBe("REFUNDED");
    expect(derivePaymentStatus(0, 0, 0)).toBe("PAID");
    const order = { total: 1_000, amountPaid: 0, amountRefunded: 0, status: "PENDING_PAYMENT" as const, depositRequired: 400 };
    expect(amountDueNow(order)).toBe(400);
    expect(amountDueNow({ ...order, amountPaid: 400, status: "CONFIRMED" as const })).toBe(600);
    expect(balanceDue({ ...order, status: "CANCELLED" as const })).toBe(0);
  });
});

describe("coupons", () => {
  const now = new Date("2026-12-07T10:00:00Z");
  const coupon: CouponRecord = {
    id: "c1",
    code: "WELCOME10",
    description: "",
    campaign: "",
    type: "PERCENT",
    value: 10,
    maxDiscount: 500_000,
    minSubtotal: 1_000_000,
    startsAt: null,
    endsAt: null,
    usageLimit: 100,
    perCustomerLimit: 1,
    usedCount: 0,
    scope: { categoryIds: [], productIds: [] },
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };
  const lines = [
    { lineTotal: 3_000_000, productId: "p1", categoryId: "cakes" },
    { lineTotal: 1_000_000, productId: "p2", categoryId: "drinks" },
  ];

  it("applies a capped percentage to the whole cart", () => {
    expect(evaluateCoupon(coupon, lines, { now, customerUses: 0 })).toMatchObject({ ok: true, discount: 400_000 });
    expect(evaluateCoupon({ ...coupon, value: 50 }, lines, { now, customerUses: 0 })).toMatchObject({ ok: true, discount: 500_000 });
  });

  it("limits a scoped coupon to its categories", () => {
    const result = evaluateCoupon({ ...coupon, scope: { categoryIds: ["drinks"], productIds: [] } }, lines, { now, customerUses: 0 });
    expect(result).toMatchObject({ ok: true, discount: 100_000, eligible: [false, true] });
  });

  it("explains every reason a coupon does not apply", () => {
    expect(evaluateCoupon({ ...coupon, isActive: false }, lines, { now, customerUses: 0 })).toMatchObject({ ok: false });
    expect(evaluateCoupon({ ...coupon, endsAt: new Date("2026-12-01T00:00:00Z") }, lines, { now, customerUses: 0 })).toMatchObject({ ok: false, problem: "This code has expired." });
    expect(evaluateCoupon({ ...coupon, usedCount: 100 }, lines, { now, customerUses: 0 })).toMatchObject({ ok: false });
    expect(evaluateCoupon(coupon, lines, { now, customerUses: 1 })).toMatchObject({ ok: false, problem: "You have already used this code." });
    expect(evaluateCoupon(coupon, [{ lineTotal: 500_000, productId: "p1", categoryId: "cakes" }], { now, customerUses: 0 })).toMatchObject({ ok: false });
    expect(couponState({ ...coupon, startsAt: new Date("2027-01-01T00:00:00Z") }, now)).toBe("scheduled");
  });
});

describe("Paystack webhooks", () => {
  const secret = "sk_test_signature_check";
  const provider = new PaystackProvider(secret, "http://unused");
  const sign = (body: string) => createHmac("sha512", secret).update(body).digest("hex");

  it("accepts a correctly signed charge and drops what we must not keep", () => {
    const body = JSON.stringify({ event: "charge.success", data: { id: 42, reference: "JC-1", amount: 1000, authorization: { authorization_code: "AUTH_secret", last4: "4081" }, customer: { email: "a@b.c" } } });
    const parsed = provider.parseWebhook(body, sign(body));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.event).toMatchObject({ kind: "charge", reference: "JC-1", dedupeKey: "charge.success:42" });
    const serialised = JSON.stringify(parsed.event.payload);
    expect(serialised).not.toContain("AUTH_secret");
    expect(serialised).not.toContain("a@b.c");
  });

  it("rejects a missing, wrong or tampered signature", () => {
    const body = JSON.stringify({ event: "charge.success", data: { id: 1, reference: "JC-1" } });
    expect(provider.parseWebhook(body, null)).toEqual({ ok: false, reason: "bad_signature" });
    expect(provider.parseWebhook(body, "0".repeat(128))).toEqual({ ok: false, reason: "bad_signature" });
    expect(provider.parseWebhook(body.replace("JC-1", "JC-2"), sign(body))).toEqual({ ok: false, reason: "bad_signature" });
  });

  it("maps refund events", () => {
    const body = JSON.stringify({ event: "refund.processed", data: { id: 9, transaction_reference: "JC-1", amount: 5000 } });
    const parsed = provider.parseWebhook(body, sign(body));
    expect(parsed).toMatchObject({ ok: true, event: { kind: "refund", status: "processed", amount: 5000, reference: "JC-1" } });
  });
});

describe("infrastructure helpers", () => {
  it("keeps secrets and addresses out of logs", () => {
    const redacted = loggerTest.redact({ orderId: "o1", password: "x", nested: { authorization: "Bearer y", line1: "12 Road" }, list: [{ token: "t" }] }) as Record<string, unknown>;
    expect(JSON.stringify(redacted)).not.toMatch(/Bearer y|12 Road|"x"|"t"/);
    expect(redacted.orderId).toBe("o1");
  });

  it("round-trips dates through the data cache encoding", () => {
    const value = { at: new Date("2026-12-07T10:00:00Z"), list: [new Date(0)], plain: "x", nested: { n: 1 } };
    expect(cacheTest.decode(cacheTest.encode(value))).toEqual(value);
  });
});
