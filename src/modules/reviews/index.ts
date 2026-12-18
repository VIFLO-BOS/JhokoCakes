import "server-only";
import { AppError, errors } from "@/lib/result";
import { cached, invalidate, tags } from "@/server/cache";
import { fromDoc } from "@/server/db/collections";
import { col, newId, toObjectId } from "@/server/db/mongo";
import { prisma } from "@/server/db/prisma";
import { getProductById, setProductRating } from "@/modules/catalog";
import type { Paginated } from "@/modules/catalog/types";
import { reviewInputSchema, type RatingSummary, type Review, type ReviewInput, type ReviewStatus } from "@/modules/reviews/types";

export * from "@/modules/reviews/types";

/**
 * Product reviews (MongoDB). Only customers with a completed order containing the product may
 * review it, once; reviews appear after staff approve them. A product's rating summary is
 * derived from its approved reviews and can be rebuilt at any time.
 */

// ─────────────────────────────── Public reads ───────────────────────────────

async function readApproved(productId: string): Promise<{ reviews: Review[]; summary: RatingSummary }> {
  const docs = await (await col("reviews")).find({ productId, status: "approved" }).sort({ createdAt: -1 }).limit(100).toArray();
  const reviews = docs.map((doc) => fromDoc(doc) as Review);
  const distribution: RatingSummary["distribution"] = [0, 0, 0, 0, 0];
  for (const review of reviews) distribution[review.rating - 1] = (distribution[review.rating - 1] ?? 0) + 1;
  const count = reviews.length;
  const average = count ? Math.round((reviews.reduce((total, review) => total + review.rating, 0) / count) * 10) / 10 : 0;
  return { reviews, summary: { average, count, distribution } };
}

const readApprovedCached = cached(readApproved, ["reviews:approved"], { tags: (productId: string) => [tags.reviews(productId)], revalidate: 600 });

/** Approved reviews for a product with its rating summary. Cached. */
export function getProductReviews(productId: string): Promise<{ reviews: Review[]; summary: RatingSummary }> {
  return readApprovedCached(productId);
}

/** The shop's rating across every approved review, and the first names of the latest reviewers. */
export type StoreRating = { average: number; count: number; recentNames: string[] };

async function readStoreRating(): Promise<StoreRating> {
  const reviews = await col("reviews");
  const [summary] = await reviews.aggregate<{ average: number; count: number }>([{ $match: { status: "approved" } }, { $group: { _id: null, average: { $avg: "$rating" }, count: { $sum: 1 } } }]).toArray();
  const latest = await reviews.find({ status: "approved" }, { projection: { authorName: 1 } }).sort({ createdAt: -1 }).limit(20).toArray();
  const recentNames = [...new Set(latest.map((doc) => doc.authorName.trim().split(/\s+/)[0] ?? "").filter(Boolean))].slice(0, 3);
  return { average: summary ? Math.round(summary.average * 10) / 10 : 0, count: summary?.count ?? 0, recentNames };
}

/** Cached for ten minutes: moderation changes it rarely and the storefront shows it everywhere. */
export const getStoreRating = cached(readStoreRating, ["reviews:store"], { tags: ["reviews"], revalidate: 600 });

// ─────────────────────────────── Customer ───────────────────────────────

/** The completed order that entitles this customer to review this product, if any. */
async function qualifyingOrder(userId: string, productId: string): Promise<string | null> {
  const item = await prisma.orderItem.findFirst({ where: { productRef: productId, order: { userId, status: "COMPLETED" } }, select: { orderId: true }, orderBy: { order: { completedAt: "desc" } } });
  return item?.orderId ?? null;
}

export type Reviewable = { productId: string; productName: string; productSlug: string | null; orderId: string; existing: Pick<Review, "id" | "rating" | "title" | "body" | "status"> | null };

/** Products from the customer's completed orders, with any review they have already written. */
export async function listReviewable(userId: string, orderId?: string): Promise<Reviewable[]> {
  const items = await prisma.orderItem.findMany({
    where: { productRef: { not: null }, order: { userId, status: "COMPLETED", ...(orderId ? { id: orderId } : {}) } },
    select: { productRef: true, productSlug: true, name: true, orderId: true },
    orderBy: { order: { completedAt: "desc" } },
    take: 200,
  });
  const seen = new Map<string, Reviewable>();
  for (const item of items) {
    if (!item.productRef || seen.has(item.productRef)) continue;
    seen.set(item.productRef, { productId: item.productRef, productName: item.name, productSlug: item.productSlug, orderId: item.orderId, existing: null });
  }
  if (seen.size === 0) return [];
  const written = await (await col("reviews")).find({ userId, productId: { $in: [...seen.keys()] } }).toArray();
  for (const doc of written) {
    const entry = seen.get(doc.productId);
    if (entry) entry.existing = { id: doc._id.toHexString(), rating: doc.rating, title: doc.title, body: doc.body, status: doc.status };
  }
  return [...seen.values()];
}

/** Creates the customer's review of a product, or updates it. Either way it goes back to staff for approval. */
export async function submitReview(user: { id: string; name: string }, input: ReviewInput): Promise<Review> {
  const data = reviewInputSchema.parse(input);
  const orderId = await qualifyingOrder(user.id, data.productId);
  if (!orderId) throw new AppError("not_eligible", "You can review a product once an order containing it has been completed.");
  const product = await getProductById(data.productId);
  const snapshot = product ? { productName: product.name, productSlug: product.slug } : await prisma.orderItem.findFirst({ where: { orderId, productRef: data.productId }, select: { name: true, productSlug: true } }).then((item) => ({ productName: item?.name ?? "Product", productSlug: item?.productSlug ?? "" }));

  const now = new Date();
  const firstName = user.name.trim().split(/\s+/)[0] ?? "Customer";
  const initial = user.name.trim().split(/\s+/)[1]?.[0];
  const doc = await (await col("reviews")).findOneAndUpdate(
    { userId: user.id, productId: data.productId },
    {
      $set: { rating: data.rating, title: data.title, body: data.body, status: "pending", orderId, ...snapshot, authorName: initial ? `${firstName} ${initial}.` : firstName, updatedAt: now, moderatedBy: null },
      $setOnInsert: { _id: newId(), userId: user.id, productId: data.productId, adminReply: null, repliedAt: null, createdAt: now },
    },
    { upsert: true, returnDocument: "after" },
  );
  // An edited review leaves the public list until it is approved again.
  await refreshProductRating(data.productId);
  return fromDoc(doc!) as Review;
}

// ─────────────────────────────── Staff ───────────────────────────────

export async function listReviewsForModeration(options: { status?: ReviewStatus | "all"; page?: number; pageSize?: number } = {}): Promise<Paginated<Review>> {
  const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 20));
  const page = Math.max(1, options.page ?? 1);
  const filter = options.status && options.status !== "all" ? { status: options.status } : {};
  const collection = await col("reviews");
  const [docs, total] = await Promise.all([
    collection
      .find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .toArray(),
    collection.countDocuments(filter),
  ]);
  return { items: docs.map((doc) => fromDoc(doc) as Review), total, page, pageSize, pageCount: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function countPendingReviews(): Promise<number> {
  return (await col("reviews")).countDocuments({ status: "pending" });
}

/** Recomputes and stores a product's rating summary from its approved reviews. */
export async function refreshProductRating(productId: string): Promise<void> {
  const [row] = await (await col("reviews")).aggregate<{ average: number; count: number }>([{ $match: { productId, status: "approved" } }, { $group: { _id: null, average: { $avg: "$rating" }, count: { $sum: 1 } } }]).toArray();
  await setProductRating(productId, { average: row ? Math.round(row.average * 10) / 10 : 0, count: row?.count ?? 0 });
  invalidate(tags.reviews(productId));
}

export async function moderateReview(reviewId: string, status: Exclude<ReviewStatus, "pending">, moderatorId: string): Promise<Review> {
  const objectId = toObjectId(reviewId);
  if (!objectId) throw errors.notFound("That review");
  const doc = await (await col("reviews")).findOneAndUpdate({ _id: objectId }, { $set: { status, moderatedBy: moderatorId, updatedAt: new Date() } }, { returnDocument: "after" });
  if (!doc) throw errors.notFound("That review");
  await refreshProductRating(doc.productId);
  return fromDoc(doc) as Review;
}

export async function replyToReview(reviewId: string, reply: string): Promise<Review> {
  const objectId = toObjectId(reviewId);
  if (!objectId) throw errors.notFound("That review");
  const text = reply.trim().slice(0, 1000);
  const doc = await (await col("reviews")).findOneAndUpdate({ _id: objectId }, { $set: { adminReply: text || null, repliedAt: text ? new Date() : null, updatedAt: new Date() } }, { returnDocument: "after" });
  if (!doc) throw errors.notFound("That review");
  invalidate(tags.reviews(doc.productId));
  return fromDoc(doc) as Review;
}

export async function deleteReview(reviewId: string): Promise<void> {
  const objectId = toObjectId(reviewId);
  if (!objectId) throw errors.notFound("That review");
  const doc = await (await col("reviews")).findOneAndDelete({ _id: objectId });
  if (doc) await refreshProductRating(doc.productId);
}
