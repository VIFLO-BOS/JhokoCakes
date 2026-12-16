import "server-only";
import type { Filter } from "mongodb";
import { fromDoc, type Doc } from "@/server/db/collections";
import { col, escapeRegex } from "@/server/db/mongo";
import type { Paginated } from "@/modules/catalog/types";
import type { ContactMessage, NewsletterSubscriber } from "@/modules/content/types";

/**
 * Read-only lookups for the staff messages inbox (`message:read`): contact form messages with
 * search and per-status counts, and the newsletter list page by page.
 */

const PAGE_SIZE = 20;

/** "inbox" is everything not archived. */
export const CONTACT_MESSAGE_VIEWS = ["inbox", "new", "read", "archived", "all"] as const;
export type ContactMessageView = (typeof CONTACT_MESSAGE_VIEWS)[number];

function searchPattern(query: string | undefined): RegExp | null {
  const text = typeof query === "string" ? query.trim().slice(0, 80) : "";
  return text ? new RegExp(escapeRegex(text), "i") : null;
}

function clampPage(page: number | undefined): number {
  return Math.max(1, Math.min(10_000, Math.trunc(page ?? 1) || 1));
}

export async function listContactMessagesForStaff(options: { view?: ContactMessageView; query?: string; page?: number } = {}): Promise<Paginated<ContactMessage>> {
  const page = clampPage(options.page);
  const filter: Filter<Doc<ContactMessage>> = {};
  const view = options.view ?? "inbox";
  if (view === "inbox") filter.status = { $in: ["new", "read"] };
  else if (view !== "all") filter.status = view;

  const pattern = searchPattern(options.query);
  if (pattern) filter.$or = [{ name: pattern }, { email: pattern }, { phone: pattern }, { subject: pattern }, { message: pattern }];

  const collection = await col("contactMessages");
  const [docs, total] = await Promise.all([
    collection
      .find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .toArray(),
    collection.countDocuments(filter),
  ]);
  return { items: docs.map((doc) => fromDoc(doc) as ContactMessage), total, page, pageSize: PAGE_SIZE, pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function countContactMessagesByStatus(): Promise<Record<ContactMessage["status"], number>> {
  const counts: Record<ContactMessage["status"], number> = { new: 0, read: 0, archived: 0 };
  const groups = await (await col("contactMessages")).aggregate<{ _id: string; count: number }>([{ $group: { _id: "$status", count: { $sum: 1 } } }]).toArray();
  for (const group of groups) {
    if (group._id === "new" || group._id === "read" || group._id === "archived") counts[group._id] = group.count;
  }
  return counts;
}

export type SubscriberRow = Pick<NewsletterSubscriber, "id" | "email" | "status" | "source" | "createdAt" | "updatedAt">;

export async function listNewsletterSubscribersForStaff(options: { status?: NewsletterSubscriber["status"]; query?: string; page?: number } = {}): Promise<Paginated<SubscriberRow>> {
  const page = clampPage(options.page);
  const filter: Filter<Doc<NewsletterSubscriber>> = {};
  if (options.status) filter.status = options.status;
  const pattern = searchPattern(options.query);
  if (pattern) filter.email = pattern;

  const collection = await col("newsletterSubscribers");
  const [docs, total] = await Promise.all([
    collection
      .find(filter, { projection: { email: 1, status: 1, source: 1, createdAt: 1, updatedAt: 1 } })
      .sort({ createdAt: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .toArray(),
    collection.countDocuments(filter),
  ]);
  return { items: docs.map((doc) => fromDoc(doc) as SubscriberRow), total, page, pageSize: PAGE_SIZE, pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function countNewsletterSubscribers(): Promise<Record<NewsletterSubscriber["status"], number>> {
  const counts: Record<NewsletterSubscriber["status"], number> = { subscribed: 0, unsubscribed: 0 };
  const groups = await (await col("newsletterSubscribers")).aggregate<{ _id: string; count: number }>([{ $group: { _id: "$status", count: { $sum: 1 } } }]).toArray();
  for (const group of groups) {
    if (group._id === "subscribed" || group._id === "unsubscribed") counts[group._id] = group.count;
  }
  return counts;
}
