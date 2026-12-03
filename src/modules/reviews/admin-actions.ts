"use server";

import { z } from "zod";
import { action } from "@/server/action";
import { audit } from "@/server/audit";
import { RATE_LIMITS } from "@/server/rate-limit";
import { deleteReview, moderateReview, replyToReview } from "@/modules/reviews";

/** Staff actions for review moderation. All need `review:moderate`. */

const reviewId = z.string().regex(/^[a-f0-9]{24}$/i, "Unknown review");
const moderate = { access: "review:moderate", rateLimit: RATE_LIMITS.staffWrite } as const;

export const moderateReviewAction = action(
  { name: "reviews.moderate", ...moderate, input: z.object({ id: reviewId, status: z.enum(["approved", "rejected"]) }) },
  async ({ input, user, ip }) => {
    const review = await moderateReview(input.id, input.status, user.id);
    await audit({
      actor: user,
      action: input.status === "approved" ? "review.approve" : "review.reject",
      entityType: "review",
      entityId: review.id,
      summary: `${input.status === "approved" ? "Approved" : "Rejected"} a ${review.rating}-star review of "${review.productName}" by ${review.authorName}`,
      changes: { status: input.status, productId: review.productId },
      ip,
    });
    return { id: review.id, status: review.status };
  },
);

export const replyToReviewAction = action(
  { name: "reviews.reply", ...moderate, input: z.object({ id: reviewId, reply: z.string().trim().max(1000, "Keep the reply under 1,000 characters") }) },
  async ({ input, user, ip }) => {
    const review = await replyToReview(input.id, input.reply);
    await audit({
      actor: user,
      action: review.adminReply ? "review.reply" : "review.reply_removed",
      entityType: "review",
      entityId: review.id,
      summary: review.adminReply ? `Replied to a review of "${review.productName}"` : `Removed the reply to a review of "${review.productName}"`,
      changes: { reply: review.adminReply },
      ip,
    });
    return { id: review.id, adminReply: review.adminReply };
  },
);

export const deleteReviewAction = action({ name: "reviews.delete", ...moderate, input: z.object({ id: reviewId }) }, async ({ input, user, ip }) => {
  await deleteReview(input.id);
  await audit({ actor: user, action: "review.delete", entityType: "review", entityId: input.id, summary: "Deleted a review", ip });
  return { id: input.id };
});
