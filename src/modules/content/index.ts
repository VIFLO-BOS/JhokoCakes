import "server-only";
import { normalisePhone } from "@/lib/phone";
import { errors } from "@/lib/result";
import { cached, invalidate, tags } from "@/server/cache";
import { fromDoc } from "@/server/db/collections";
import { col, newId, toObjectId } from "@/server/db/mongo";
import { env } from "@/server/env";
import { derivedToken, sha256, verifyDerivedToken } from "@/server/request";
import { DEFAULT_CONTENT } from "@/modules/content/defaults";
import {
  contactMessageInputSchema,
  contentSchemas,
  faqInputSchema,
  galleryItemInputSchema,
  testimonialInputSchema,
  type ContactMessage,
  type ContactMessageInput,
  type ContentKey,
  type ContentMap,
  type Faq,
  type FaqInput,
  type GalleryItem,
  type GalleryItemInput,
  type Testimonial,
  type TestimonialInput,
} from "@/modules/content/types";

export * from "@/modules/content/types";
export { DEFAULT_CONTENT } from "@/modules/content/defaults";

/**
 * Staff-editable content (ARCHITECTURE §7.2). Visitors always see the `published` value;
 * staff edit a `draft` and publish when ready. Reads are cached and fall back to defaults.
 *
 * Seeded sample testimonials and gallery items are never shown on a production deployment:
 * invented customer quotes must not go live.
 */

// ─────────────────────────────── Page content ───────────────────────────────

async function readPublished<K extends ContentKey>(key: K): Promise<ContentMap[K]> {
  const doc = await (await col("content")).findOne({ key });
  if (!doc) return DEFAULT_CONTENT[key];
  const parsed = contentSchemas[key].safeParse(doc.published);
  return (parsed.success ? parsed.data : DEFAULT_CONTENT[key]) as ContentMap[K];
}

const readPublishedCached = cached(readPublished, ["content:published"], { tags: (key: ContentKey) => [tags.contentAll, tags.content(key)] }) as typeof readPublished;

/** What visitors see for a content key. */
export function getContent<K extends ContentKey>(key: K): Promise<ContentMap[K]> {
  return readPublishedCached(key);
}

export type ContentForEdit<K extends ContentKey> = { key: K; published: ContentMap[K]; draft: ContentMap[K] | null; version: number; updatedAt: Date | null; publishedAt: Date | null; hasUnpublishedChanges: boolean };

/** Published and draft values for the editor. */
export async function getContentForEdit<K extends ContentKey>(key: K): Promise<ContentForEdit<K>> {
  const doc = await (await col("content")).findOne({ key });
  const published = await readPublished(key);
  const draftParsed = doc?.draft ? contentSchemas[key].safeParse(doc.draft) : null;
  const draft = draftParsed?.success ? (draftParsed.data as ContentMap[K]) : null;
  return { key, published, draft, version: doc?.version ?? 0, updatedAt: doc?.updatedAt ?? null, publishedAt: doc?.publishedAt ?? null, hasUnpublishedChanges: draft !== null };
}

/** Saves work in progress without changing what visitors see. */
export async function saveContentDraft<K extends ContentKey>(key: K, value: unknown, userId: string): Promise<void> {
  const parsed = contentSchemas[key].parse(value);
  const now = new Date();
  await (await col("content")).updateOne(
    { key },
    { $set: { draft: parsed, updatedAt: now, updatedBy: userId }, $setOnInsert: { _id: newId(), key, published: DEFAULT_CONTENT[key], version: 0, publishedAt: null } },
    { upsert: true },
  );
}

/** Makes a value live. Pass the value to publish directly, or omit it to publish the saved draft. */
export async function publishContent<K extends ContentKey>(key: K, value: unknown | undefined, userId: string): Promise<ContentMap[K]> {
  const collection = await col("content");
  let next = value;
  if (next === undefined) {
    const doc = await collection.findOne({ key });
    if (!doc?.draft) throw errors.conflict("There are no unpublished changes.");
    next = doc.draft;
  }
  const parsed = contentSchemas[key].parse(next) as ContentMap[K];
  const now = new Date();
  await collection.updateOne(
    { key },
    { $set: { published: parsed, draft: null, updatedAt: now, updatedBy: userId, publishedAt: now }, $inc: { version: 1 }, $setOnInsert: { _id: newId(), key } },
    { upsert: true },
  );
  invalidate(tags.contentAll, tags.content(key));
  return parsed;
}

export async function discardContentDraft(key: ContentKey): Promise<void> {
  await (await col("content")).updateOne({ key }, { $set: { draft: null } });
}

// ─────────────────────────────── Testimonials ───────────────────────────────

/** Samples are for development and previews only. */
function hideSamples<T extends { isSample: boolean }>(items: T[]): T[] {
  return env.isProduction ? items.filter((item) => !item.isSample) : items;
}

async function readTestimonials(): Promise<Testimonial[]> {
  const docs = await (await col("testimonials")).find({}).sort({ position: 1, createdAt: -1 }).toArray();
  return docs.map((doc) => fromDoc(doc) as Testimonial);
}
const testimonialsCached = cached(readTestimonials, ["content:testimonials"], { tags: [tags.testimonials] });

export async function listTestimonials(options: { publishedOnly?: boolean } = {}): Promise<Testimonial[]> {
  const all = await testimonialsCached();
  return options.publishedOnly ? hideSamples(all.filter((item) => item.isPublished)) : all;
}

export async function saveTestimonial(id: string | null, input: TestimonialInput): Promise<Testimonial> {
  const data = testimonialInputSchema.parse(input);
  const collection = await col("testimonials");
  const now = new Date();
  if (id) {
    const objectId = toObjectId(id);
    if (!objectId) throw errors.notFound("That testimonial");
    // Editing a sample makes it the business's own words.
    const result = await collection.findOneAndUpdate({ _id: objectId }, { $set: { ...data, isSample: false, updatedAt: now } }, { returnDocument: "after" });
    if (!result) throw errors.notFound("That testimonial");
    invalidate(tags.testimonials);
    return fromDoc(result) as Testimonial;
  }
  const last = await collection.find({}).sort({ position: -1 }).limit(1).next();
  const doc = { _id: newId(), ...data, position: (last?.position ?? -1) + 1, isSample: false, createdAt: now, updatedAt: now };
  await collection.insertOne(doc);
  invalidate(tags.testimonials);
  return fromDoc(doc) as Testimonial;
}

export async function deleteTestimonial(id: string): Promise<void> {
  const objectId = toObjectId(id);
  if (!objectId) throw errors.notFound("That testimonial");
  await (await col("testimonials")).deleteOne({ _id: objectId });
  invalidate(tags.testimonials);
}

// ─────────────────────────────── FAQs ───────────────────────────────

async function readFaqs(): Promise<Faq[]> {
  const docs = await (await col("faqs")).find({}).sort({ group: 1, position: 1, createdAt: 1 }).toArray();
  return docs.map((doc) => fromDoc(doc) as Faq);
}
const faqsCached = cached(readFaqs, ["content:faqs"], { tags: [tags.faqs] });

export async function listFaqs(options: { publishedOnly?: boolean; homeOnly?: boolean } = {}): Promise<Faq[]> {
  let all = await faqsCached();
  if (options.publishedOnly) all = all.filter((item) => item.isPublished);
  if (options.homeOnly) all = all.filter((item) => item.showOnHome);
  return all;
}

export async function saveFaq(id: string | null, input: FaqInput): Promise<Faq> {
  const data = faqInputSchema.parse(input);
  const collection = await col("faqs");
  const now = new Date();
  if (id) {
    const objectId = toObjectId(id);
    if (!objectId) throw errors.notFound("That question");
    const result = await collection.findOneAndUpdate({ _id: objectId }, { $set: { ...data, updatedAt: now } }, { returnDocument: "after" });
    if (!result) throw errors.notFound("That question");
    invalidate(tags.faqs);
    return fromDoc(result) as Faq;
  }
  const last = await collection.find({ group: data.group }).sort({ position: -1 }).limit(1).next();
  const doc = { _id: newId(), ...data, position: (last?.position ?? -1) + 1, createdAt: now, updatedAt: now };
  await collection.insertOne(doc);
  invalidate(tags.faqs);
  return fromDoc(doc) as Faq;
}

export async function deleteFaq(id: string): Promise<void> {
  const objectId = toObjectId(id);
  if (!objectId) throw errors.notFound("That question");
  await (await col("faqs")).deleteOne({ _id: objectId });
  invalidate(tags.faqs);
}

// ─────────────────────────────── Gallery ───────────────────────────────

async function readGallery(): Promise<GalleryItem[]> {
  const docs = await (await col("gallery")).find({}).sort({ position: 1, createdAt: -1 }).toArray();
  return docs.map((doc) => fromDoc(doc) as GalleryItem);
}
const galleryCached = cached(readGallery, ["content:gallery"], { tags: [tags.gallery] });

export async function listGallery(options: { publishedOnly?: boolean; limit?: number } = {}): Promise<GalleryItem[]> {
  let all = await galleryCached();
  if (options.publishedOnly) all = hideSamples(all.filter((item) => item.isPublished));
  return options.limit ? all.slice(0, options.limit) : all;
}

export async function saveGalleryItem(id: string | null, input: GalleryItemInput): Promise<GalleryItem> {
  const data = galleryItemInputSchema.parse(input);
  const collection = await col("gallery");
  const now = new Date();
  if (id) {
    const objectId = toObjectId(id);
    if (!objectId) throw errors.notFound("That photo");
    const result = await collection.findOneAndUpdate({ _id: objectId }, { $set: { ...data, isSample: false, updatedAt: now } }, { returnDocument: "after" });
    if (!result) throw errors.notFound("That photo");
    invalidate(tags.gallery);
    return fromDoc(result) as GalleryItem;
  }
  const last = await collection.find({}).sort({ position: -1 }).limit(1).next();
  const doc = { _id: newId(), ...data, position: (last?.position ?? -1) + 1, isSample: false, createdAt: now, updatedAt: now };
  await collection.insertOne(doc);
  invalidate(tags.gallery);
  return fromDoc(doc) as GalleryItem;
}

export async function deleteGalleryItem(id: string): Promise<void> {
  const objectId = toObjectId(id);
  if (!objectId) throw errors.notFound("That photo");
  await (await col("gallery")).deleteOne({ _id: objectId });
  invalidate(tags.gallery);
}

/** Saves a new display order for testimonials, FAQs or gallery items. */
export async function reorderContentItems(kind: "testimonials" | "faqs" | "gallery", orderedIds: string[]): Promise<void> {
  const operations = orderedIds
    .map((id, position) => ({ id: toObjectId(id), position }))
    .filter((entry): entry is { id: NonNullable<ReturnType<typeof toObjectId>>; position: number } => entry.id !== null)
    .map((entry) => ({ updateOne: { filter: { _id: entry.id }, update: { $set: { position: entry.position } } } }));
  if (operations.length) await (await col(kind)).bulkWrite(operations as never);
  invalidate(kind === "testimonials" ? tags.testimonials : kind === "faqs" ? tags.faqs : tags.gallery);
}

// ─────────────────────────────── Contact messages ───────────────────────────────

/** Stores a message from the contact form. Returns null when the honeypot was filled (a bot): nothing is stored. */
export async function createContactMessage(input: ContactMessageInput): Promise<ContactMessage | null> {
  // Before validation: the strict schema rejects a filled honeypot, and the bot must not learn that.
  if (input.company) return null;
  const data = contactMessageInputSchema.parse(input);
  let phone = "";
  if (data.phone) {
    const normalised = normalisePhone(data.phone);
    if (!normalised) throw errors.invalid("Please check the phone number.", { phone: ["Enter a valid phone number, or leave it empty."] });
    phone = normalised;
  }
  const doc = { _id: newId(), name: data.name, email: data.email.toLowerCase(), phone, subject: data.subject, message: data.message, status: "new" as const, createdAt: new Date() };
  await (await col("contactMessages")).insertOne(doc);
  return fromDoc(doc) as ContactMessage;
}

export async function listContactMessages(options: { status?: ContactMessage["status"]; page?: number; pageSize?: number } = {}): Promise<{ items: ContactMessage[]; total: number; page: number; pageSize: number; pageCount: number }> {
  const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 20));
  const page = Math.max(1, options.page ?? 1);
  const filter = options.status ? { status: options.status } : {};
  const collection = await col("contactMessages");
  const [docs, total] = await Promise.all([
    collection
      .find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .toArray(),
    collection.countDocuments(filter),
  ]);
  return { items: docs.map((doc) => fromDoc(doc) as ContactMessage), total, page, pageSize, pageCount: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function setContactMessageStatus(id: string, status: ContactMessage["status"]): Promise<void> {
  const objectId = toObjectId(id);
  if (!objectId) throw errors.notFound("That message");
  await (await col("contactMessages")).updateOne({ _id: objectId }, { $set: { status } });
}

export async function countNewContactMessages(): Promise<number> {
  return (await col("contactMessages")).countDocuments({ status: "new" });
}

// ─────────────────────────────── Newsletter ───────────────────────────────

/** The private unsubscribe link for an address. Derived from the server secret, so it never needs storing. */
export function unsubscribePath(email: string): string {
  const address = email.toLowerCase();
  return `/newsletter/unsubscribe?e=${encodeURIComponent(address)}&t=${derivedToken("newsletter", address)}`;
}

/** Adds an address to the list. Returns whether it was newly subscribed (so the welcome is sent once). */
export async function subscribeToNewsletter(email: string, source: string): Promise<{ isNew: boolean }> {
  const address = email.trim().toLowerCase();
  const collection = await col("newsletterSubscribers");
  const now = new Date();
  const existing = await collection.findOne({ email: address });
  if (existing?.status === "subscribed") return { isNew: false };
  await collection.updateOne(
    { email: address },
    { $set: { status: "subscribed", updatedAt: now }, $setOnInsert: { _id: newId(), email: address, unsubscribeTokenHash: sha256(derivedToken("newsletter", address)), source: source.slice(0, 40), createdAt: now } },
    { upsert: true },
  );
  return { isNew: true };
}

export async function unsubscribeFromNewsletter(email: string, token: string): Promise<boolean> {
  const address = email.trim().toLowerCase();
  if (!verifyDerivedToken("newsletter", address, token)) return false;
  await (await col("newsletterSubscribers")).updateOne({ email: address }, { $set: { status: "unsubscribed", updatedAt: new Date() } });
  return true;
}

export async function listNewsletterSubscribers(limit = 500): Promise<{ email: string; status: string; source: string; createdAt: Date }[]> {
  const docs = await (await col("newsletterSubscribers")).find({}).sort({ createdAt: -1 }).limit(limit).toArray();
  return docs.map((doc) => ({ email: doc.email, status: doc.status, source: doc.source, createdAt: doc.createdAt }));
}
