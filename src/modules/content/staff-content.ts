import "server-only";
import { errors } from "@/lib/result";
import { invalidate, tags } from "@/server/cache";
import { col, toObjectId } from "@/server/db/mongo";

/**
 * Small writes for the staff content screen that the main module does not offer.
 *
 * Showing or hiding a testimonial, question or gallery photo only flips `isPublished`. Saving the
 * whole item through `saveTestimonial` / `saveGalleryItem` would also clear `isSample`, turning a
 * seeded placeholder into "the business's own words" just because someone hid it.
 */

export type ContentItemKind = "testimonials" | "faqs" | "gallery";

const WHAT: Record<ContentItemKind, string> = { testimonials: "That testimonial", faqs: "That question", gallery: "That photo" };

/** Shows or hides one item on the storefront. Returns a short description for the audit log. */
export async function setContentItemPublished(kind: ContentItemKind, id: string, isPublished: boolean): Promise<{ id: string; isPublished: boolean; summary: string }> {
  const objectId = toObjectId(id);
  if (!objectId) throw errors.notFound(WHAT[kind]);
  const update = { $set: { isPublished, updatedAt: new Date() } };

  let summary: string;
  if (kind === "testimonials") {
    const doc = await (await col("testimonials")).findOneAndUpdate({ _id: objectId }, update, { returnDocument: "after" });
    if (!doc) throw errors.notFound(WHAT[kind]);
    invalidate(tags.testimonials);
    summary = `the testimonial from ${doc.authorName}`;
  } else if (kind === "faqs") {
    const doc = await (await col("faqs")).findOneAndUpdate({ _id: objectId }, update, { returnDocument: "after" });
    if (!doc) throw errors.notFound(WHAT[kind]);
    invalidate(tags.faqs);
    summary = `the question "${doc.question}"`;
  } else {
    const doc = await (await col("gallery")).findOneAndUpdate({ _id: objectId }, update, { returnDocument: "after" });
    if (!doc) throw errors.notFound(WHAT[kind]);
    invalidate(tags.gallery);
    summary = doc.caption ? `the gallery photo "${doc.caption}"` : "a gallery photo";
  }
  return { id, isPublished, summary };
}
