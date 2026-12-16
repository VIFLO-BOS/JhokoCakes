import { formatInstant } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { CouponRecord } from "@/modules/promotions/types";

/** Wording for coupons in the staff screens. Browser-safe. */

export function discountLabel(coupon: Pick<CouponRecord, "type" | "value" | "maxDiscount">): string {
  if (coupon.type === "PERCENT") return `${coupon.value}% off${coupon.maxDiscount ? `, at most ${formatMoney(coupon.maxDiscount)}` : ""}`;
  if (coupon.type === "FIXED") return `${formatMoney(coupon.value)} off`;
  return "Free delivery";
}

/** "From 1 Dec 2026, 12:00 AM" / "Until 31 Dec 2026, 11:59 PM", in Lagos time. */
export function validityLines(coupon: Pick<CouponRecord, "startsAt" | "endsAt">): { from: string; to: string } {
  return {
    from: coupon.startsAt ? `From ${formatInstant(coupon.startsAt)}` : "Starts straight away",
    to: coupon.endsAt ? `Until ${formatInstant(coupon.endsAt)}` : "No end date",
  };
}

export function usesLabel(coupon: Pick<CouponRecord, "usedCount" | "usageLimit">): string {
  const used = coupon.usedCount.toLocaleString("en-NG");
  return coupon.usageLimit === null ? `${used} used, no limit` : `${used} of ${coupon.usageLimit.toLocaleString("en-NG")} used`;
}

export function scopeLabel(coupon: Pick<CouponRecord, "scope">): string {
  const { categoryIds, productIds } = coupon.scope;
  if (categoryIds.length === 0 && productIds.length === 0) return "Whole cart";
  const parts = [
    categoryIds.length ? `${categoryIds.length} ${categoryIds.length === 1 ? "category" : "categories"}` : null,
    productIds.length ? `${productIds.length} ${productIds.length === 1 ? "product" : "products"}` : null,
  ].filter(Boolean);
  return `Only ${parts.join(" and ")}`;
}

export const REDEMPTION_LABELS: Record<string, { label: string; tone: "warning" | "success" | "neutral" }> = {
  RESERVED: { label: "Reserved, awaiting payment", tone: "warning" },
  CONFIRMED: { label: "Used on a paid order", tone: "success" },
  RELEASED: { label: "Given back (order expired or cancelled)", tone: "neutral" },
};
