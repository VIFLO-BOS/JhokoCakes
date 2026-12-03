import { z } from "zod";

export const REVIEW_STATUSES = ["pending", "approved", "rejected"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const reviewSchema = z.object({
  id: z.string(),
  productId: z.string(),
  /** Kept so the review still makes sense in the moderation queue if the product is deleted. */
  productName: z.string(),
  productSlug: z.string(),
  userId: z.string(),
  /** PostgreSQL order id that proves the purchase. */
  orderId: z.string(),
  authorName: z.string(),
  rating: z.number().int().min(1).max(5),
  title: z.string().max(120),
  body: z.string().max(2000),
  status: z.enum(REVIEW_STATUSES),
  adminReply: z.string().max(1000).nullable(),
  repliedAt: z.date().nullable(),
  moderatedBy: z.string().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type Review = z.infer<typeof reviewSchema>;

export const reviewInputSchema = z.object({
  productId: z.string().regex(/^[a-f0-9]{24}$/i),
  rating: z.number().int().min(1, "Choose a rating").max(5),
  title: z.string().trim().max(120).default(""),
  body: z.string().trim().min(10, "Tell us a little more about it").max(2000),
});
export type ReviewInput = z.infer<typeof reviewInputSchema>;

export type RatingSummary = {
  average: number;
  count: number;
  /** Index 0 = one star … index 4 = five stars. */
  distribution: [number, number, number, number, number];
};
