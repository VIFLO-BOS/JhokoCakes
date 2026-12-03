"use server";

import { z } from "zod";
import { errors } from "@/lib/result";
import { action } from "@/server/action";
import { audit } from "@/server/audit";
import { RATE_LIMITS } from "@/server/rate-limit";
import { createCoupon, deleteCoupon, getCoupon, setCouponActive, updateCoupon } from "@/modules/promotions";
import { couponInputSchema, type CouponRecord } from "@/modules/promotions/types";

/** Staff actions for coupons. All need `promotion:manage`. */

const couponId = z.uuid("Unknown coupon");
const manage = { access: "promotion:manage", rateLimit: RATE_LIMITS.staffWrite } as const;

function describe(coupon: CouponRecord) {
  return {
    code: coupon.code,
    type: coupon.type,
    value: coupon.value,
    maxDiscount: coupon.maxDiscount,
    minSubtotal: coupon.minSubtotal,
    startsAt: coupon.startsAt,
    endsAt: coupon.endsAt,
    usageLimit: coupon.usageLimit,
    perCustomerLimit: coupon.perCustomerLimit,
    scope: coupon.scope,
    isActive: coupon.isActive,
  };
}

export const saveCouponAction = action(
  { name: "promotions.coupon.save", ...manage, input: z.object({ id: couponId.nullable(), data: couponInputSchema }) },
  async ({ input, user, ip }) => {
    const before = input.id ? await getCoupon(input.id) : null;
    if (input.id && !before) throw errors.notFound("That coupon");
    const coupon = input.id ? await updateCoupon(input.id, input.data) : await createCoupon(input.data, user.id);
    await audit({
      actor: user,
      action: before ? "coupon.update" : "coupon.create",
      entityType: "coupon",
      entityId: coupon.id,
      summary: before ? `Updated coupon ${coupon.code}` : `Created coupon ${coupon.code}`,
      changes: before ? { from: describe(before), to: describe(coupon) } : describe(coupon),
      ip,
    });
    return { id: coupon.id, code: coupon.code };
  },
);

export const setCouponActiveAction = action(
  { name: "promotions.coupon.active", ...manage, input: z.object({ id: couponId, isActive: z.boolean() }) },
  async ({ input, user, ip }) => {
    const before = await getCoupon(input.id);
    if (!before) throw errors.notFound("That coupon");
    await setCouponActive(input.id, input.isActive);
    await audit({
      actor: user,
      action: input.isActive ? "coupon.activate" : "coupon.deactivate",
      entityType: "coupon",
      entityId: input.id,
      summary: `${input.isActive ? "Activated" : "Deactivated"} coupon ${before.code}`,
      changes: { isActive: { from: before.isActive, to: input.isActive } },
      ip,
    });
    return { id: input.id, isActive: input.isActive };
  },
);

export const deleteCouponAction = action({ name: "promotions.coupon.delete", ...manage, input: z.object({ id: couponId }) }, async ({ input, user, ip }) => {
  const before = await getCoupon(input.id);
  if (!before) throw errors.notFound("That coupon");
  await deleteCoupon(input.id);
  await audit({ actor: user, action: "coupon.delete", entityType: "coupon", entityId: input.id, summary: `Deleted coupon ${before.code}`, changes: describe(before), ip });
  return { id: input.id };
});
