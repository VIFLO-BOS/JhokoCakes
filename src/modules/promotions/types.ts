import { z } from "zod";
import { MAX_AMOUNT_KOBO } from "@/lib/money";

/** Coupons live in PostgreSQL so usage limits are counted in the same transaction that creates the order. */

export const COUPON_TYPES = ["PERCENT", "FIXED", "FREE_DELIVERY"] as const;
export type CouponTypeValue = (typeof COUPON_TYPES)[number];

export const COUPON_TYPE_LABELS: Record<CouponTypeValue, string> = {
  PERCENT: "Percentage off",
  FIXED: "Fixed amount off",
  FREE_DELIVERY: "Free delivery",
};

export const couponScopeSchema = z.object({
  categoryIds: z.array(z.string()).max(50).default([]),
  productIds: z.array(z.string()).max(200).default([]),
});
export type CouponScope = z.infer<typeof couponScopeSchema>;

export const couponInputSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(3, "Use at least 3 characters")
      .max(30)
      .regex(/^[A-Za-z0-9_-]+$/, "Use letters, numbers, hyphens and underscores only")
      .transform((value) => value.toUpperCase()),
    description: z.string().trim().max(200).default(""),
    campaign: z.string().trim().max(80).default(""),
    type: z.enum(COUPON_TYPES),
    /** Percent: 1 to 100. Fixed: kobo. Free delivery: ignored. */
    value: z.number().int().min(0).max(MAX_AMOUNT_KOBO).default(0),
    maxDiscount: z.number().int().min(1).max(MAX_AMOUNT_KOBO).nullable().default(null),
    minSubtotal: z.number().int().min(0).max(MAX_AMOUNT_KOBO).default(0),
    /** ISO date-times, or null for "no limit". */
    startsAt: z.coerce.date().nullable().default(null),
    endsAt: z.coerce.date().nullable().default(null),
    usageLimit: z.number().int().min(1).max(1_000_000).nullable().default(null),
    perCustomerLimit: z.number().int().min(1).max(1000).nullable().default(null),
    scope: couponScopeSchema.default({ categoryIds: [], productIds: [] }),
    isActive: z.boolean().default(true),
  })
  .superRefine((value, ctx) => {
    if (value.type === "PERCENT" && (value.value < 1 || value.value > 100)) {
      ctx.addIssue({ code: "custom", path: ["value"], message: "Enter a percentage between 1 and 100" });
    }
    if (value.type === "FIXED" && value.value < 1) {
      ctx.addIssue({ code: "custom", path: ["value"], message: "Enter the amount to take off" });
    }
    if (value.startsAt && value.endsAt && value.endsAt <= value.startsAt) {
      ctx.addIssue({ code: "custom", path: ["endsAt"], message: "The end must be after the start" });
    }
  });
export type CouponInput = z.infer<typeof couponInputSchema>;

export type CouponRecord = {
  id: string;
  code: string;
  description: string;
  campaign: string;
  type: CouponTypeValue;
  value: number;
  maxDiscount: number | null;
  minSubtotal: number;
  startsAt: Date | null;
  endsAt: Date | null;
  usageLimit: number | null;
  perCustomerLimit: number | null;
  usedCount: number;
  scope: CouponScope;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type CouponState = "active" | "scheduled" | "expired" | "inactive" | "exhausted";

/** Where a coupon stands right now. */
export function couponState(coupon: Pick<CouponRecord, "isActive" | "startsAt" | "endsAt" | "usageLimit" | "usedCount">, now: Date = new Date()): CouponState {
  if (!coupon.isActive) return "inactive";
  if (coupon.endsAt && now > coupon.endsAt) return "expired";
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) return "exhausted";
  if (coupon.startsAt && now < coupon.startsAt) return "scheduled";
  return "active";
}
