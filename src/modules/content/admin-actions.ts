"use server";

import { z } from "zod";
import { AppError } from "@/lib/result";
import { action, zodFieldErrors } from "@/server/action";
import { audit } from "@/server/audit";
import { claimUploads } from "@/server/media";
import { RATE_LIMITS } from "@/server/rate-limit";
import {
  deleteFaq,
  deleteGalleryItem,
  deleteTestimonial,
  discardContentDraft,
  publishContent,
  reorderContentItems,
  saveContentDraft,
  saveFaq,
  saveGalleryItem,
  saveTestimonial,
  setContactMessageStatus,
} from "@/modules/content";
import { CONTENT_KEYS, contentSchemas, faqInputSchema, galleryItemInputSchema, testimonialInputSchema, type ContentKey } from "@/modules/content/types";

/**
 * Staff actions for site content (`content:write`) and for the contact inbox (`message:read`).
 * Page content is validated here against the schema for its key so field errors reach the editor.
 */

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, "Unknown item");
const contentKey = z.custom<ContentKey>((value) => typeof value === "string" && (CONTENT_KEYS as string[]).includes(value), "Unknown content key");
const write = { access: "content:write", rateLimit: RATE_LIMITS.staffWrite } as const;

function parseContent(key: ContentKey, value: unknown): unknown {
  const parsed = contentSchemas[key].safeParse(value);
  if (!parsed.success) throw new AppError("validation", "Please check the highlighted fields.", { fieldErrors: zodFieldErrors(parsed.error), status: 422 });
  return parsed.data;
}

/** Image references anywhere inside a content value, so their uploads can be marked as in use. */
function imageIds(value: unknown, found: string[] = []): string[] {
  if (Array.isArray(value)) for (const item of value) imageIds(item, found);
  else if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (typeof record.publicId === "string" && typeof record.provider === "string") found.push(record.publicId);
    else for (const inner of Object.values(record)) imageIds(inner, found);
  }
  return found;
}

// ─────────────────────────────── Page content ───────────────────────────────

export const saveContentDraftAction = action({ name: "content.draft.save", ...write, input: z.object({ key: contentKey, value: z.unknown() }) }, async ({ input, user, ip }) => {
  const value = parseContent(input.key, input.value);
  await saveContentDraft(input.key, value, user.id);
  await claimUploads(imageIds(value));
  await audit({ actor: user, action: "content.draft_save", entityType: "content", entityId: input.key, summary: `Saved a draft of "${input.key}"`, ip });
  return { key: input.key };
});

/** Publishes the value given, or the saved draft when no value is passed. */
export const publishContentAction = action(
  { name: "content.publish", ...write, input: z.object({ key: contentKey, value: z.unknown().optional() }) },
  async ({ input, user, ip }) => {
    const value = input.value === undefined ? undefined : parseContent(input.key, input.value);
    const published = await publishContent(input.key, value, user.id);
    await claimUploads(imageIds(published));
    await audit({ actor: user, action: "content.publish", entityType: "content", entityId: input.key, summary: `Published "${input.key}"`, ip });
    return { key: input.key };
  },
);

export const discardContentDraftAction = action({ name: "content.draft.discard", ...write, input: z.object({ key: contentKey }) }, async ({ input, user, ip }) => {
  await discardContentDraft(input.key);
  await audit({ actor: user, action: "content.draft_discard", entityType: "content", entityId: input.key, summary: `Discarded the draft of "${input.key}"`, ip });
  return { key: input.key };
});

// ─────────────────────────────── Testimonials, FAQs, gallery ───────────────────────────────

export const saveTestimonialAction = action(
  { name: "content.testimonial.save", ...write, input: z.object({ id: objectId.nullable(), data: testimonialInputSchema }) },
  async ({ input, user, ip }) => {
    const item = await saveTestimonial(input.id, input.data);
    if (item.image) await claimUploads([item.image.publicId]);
    await audit({
      actor: user,
      action: input.id ? "testimonial.update" : "testimonial.create",
      entityType: "testimonial",
      entityId: item.id,
      summary: `${input.id ? "Updated" : "Added"} the testimonial from ${item.authorName}`,
      changes: { authorName: item.authorName, rating: item.rating, isPublished: item.isPublished },
      ip,
    });
    return { id: item.id };
  },
);

export const deleteTestimonialAction = action({ name: "content.testimonial.delete", ...write, input: z.object({ id: objectId }) }, async ({ input, user, ip }) => {
  await deleteTestimonial(input.id);
  await audit({ actor: user, action: "testimonial.delete", entityType: "testimonial", entityId: input.id, summary: "Deleted a testimonial", ip });
  return { id: input.id };
});

export const saveFaqAction = action({ name: "content.faq.save", ...write, input: z.object({ id: objectId.nullable(), data: faqInputSchema }) }, async ({ input, user, ip }) => {
  const item = await saveFaq(input.id, input.data);
  await audit({
    actor: user,
    action: input.id ? "faq.update" : "faq.create",
    entityType: "faq",
    entityId: item.id,
    summary: `${input.id ? "Updated" : "Added"} the question "${item.question}"`,
    changes: { group: item.group, showOnHome: item.showOnHome, isPublished: item.isPublished },
    ip,
  });
  return { id: item.id };
});

export const deleteFaqAction = action({ name: "content.faq.delete", ...write, input: z.object({ id: objectId }) }, async ({ input, user, ip }) => {
  await deleteFaq(input.id);
  await audit({ actor: user, action: "faq.delete", entityType: "faq", entityId: input.id, summary: "Deleted a question", ip });
  return { id: input.id };
});

export const saveGalleryItemAction = action(
  { name: "content.gallery.save", ...write, input: z.object({ id: objectId.nullable(), data: galleryItemInputSchema }) },
  async ({ input, user, ip }) => {
    const item = await saveGalleryItem(input.id, input.data);
    await claimUploads([item.image.publicId]);
    await audit({
      actor: user,
      action: input.id ? "gallery.update" : "gallery.create",
      entityType: "galleryItem",
      entityId: item.id,
      summary: `${input.id ? "Updated" : "Added"} a gallery photo${item.caption ? `: "${item.caption}"` : ""}`,
      changes: { tag: item.tag, isPublished: item.isPublished },
      ip,
    });
    return { id: item.id };
  },
);

export const deleteGalleryItemAction = action({ name: "content.gallery.delete", ...write, input: z.object({ id: objectId }) }, async ({ input, user, ip }) => {
  await deleteGalleryItem(input.id);
  await audit({ actor: user, action: "gallery.delete", entityType: "galleryItem", entityId: input.id, summary: "Deleted a gallery photo", ip });
  return { id: input.id };
});

export const reorderContentItemsAction = action(
  { name: "content.reorder", ...write, input: z.object({ kind: z.enum(["testimonials", "faqs", "gallery"]), orderedIds: z.array(objectId).min(1).max(500) }) },
  async ({ input, user, ip }) => {
    await reorderContentItems(input.kind, input.orderedIds);
    await audit({ actor: user, action: `${input.kind}.reorder`, entityType: input.kind, summary: `Changed the display order of ${input.kind === "faqs" ? "questions" : input.kind === "gallery" ? "gallery photos" : "testimonials"}`, ip });
    return { count: input.orderedIds.length };
  },
);

// ─────────────────────────────── Contact messages ───────────────────────────────

export const setContactMessageStatusAction = action(
  { name: "messages.status", access: "message:read", rateLimit: RATE_LIMITS.staffWrite, input: z.object({ id: objectId, status: z.enum(["new", "read", "archived"]) }) },
  async ({ input, user, ip }) => {
    await setContactMessageStatus(input.id, input.status);
    await audit({ actor: user, action: "message.status", entityType: "contactMessage", entityId: input.id, summary: `Marked a contact message as ${input.status}`, changes: { status: input.status }, ip });
    return { id: input.id, status: input.status };
  },
);
