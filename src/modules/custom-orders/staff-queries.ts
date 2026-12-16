import "server-only";
import type { Filter, Sort } from "mongodb";
import { fromDoc, type Doc } from "@/server/db/collections";
import { col, escapeRegex } from "@/server/db/mongo";
import type { Paginated } from "@/modules/catalog/types";
import { OPEN_INQUIRY_STATUSES, type InquiryListRow, type StaffInquiryFilters } from "@/modules/custom-orders";
import { INQUIRY_STATUSES, type Inquiry } from "@/modules/custom-orders/types";

/**
 * Read-only lookups for the staff custom order screens that the main module does not cover:
 * a sortable request list, the people requests are assigned to, and finding a request by its
 * JCR reference as well as by its id.
 */

export const INQUIRY_SORTS = ["newest", "oldest", "event-soonest", "event-latest", "updated"] as const;
export type InquirySort = (typeof INQUIRY_SORTS)[number];

const PAGE_SIZE = 20;
const OBJECT_ID = /^[a-f0-9]{24}$/i;
const REFERENCE = /^JCR-\d{6}-\d{4,6}$/i;

const LIST_PROJECTION = {
  reference: 1,
  contact: 1,
  eventType: 1,
  cakeType: 1,
  eventDate: 1,
  eventTime: 1,
  budgetMin: 1,
  budgetMax: 1,
  fulfilmentMethod: 1,
  status: 1,
  assignedToId: 1,
  assignedToName: 1,
  createdAt: 1,
  updatedAt: 1,
} as const;

/** Event dates are "YYYY-MM-DD", so they sort as text in calendar order. */
const SORTS: Record<InquirySort, Sort> = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  "event-soonest": { eventDate: 1, eventTime: 1, createdAt: 1 },
  "event-latest": { eventDate: -1, eventTime: -1, createdAt: -1 },
  updated: { updatedAt: -1 },
};

/** The staff request list: the module's filters plus a choice of order. The caller must already have checked `inquiry:read`. */
export async function listInquiriesForStaffSorted(filters: StaffInquiryFilters & { sort?: InquirySort } = {}): Promise<Paginated<InquiryListRow>> {
  const page = Math.max(1, Math.min(10_000, Math.trunc(filters.page ?? 1) || 1));
  const filter: Filter<Doc<Inquiry>> = {};

  if (filters.status === "open") filter.status = { $in: [...OPEN_INQUIRY_STATUSES] };
  else if (filters.status && filters.status !== "all" && (INQUIRY_STATUSES as readonly string[]).includes(filters.status)) filter.status = filters.status;

  if (filters.assignedTo === "unassigned") filter.assignedToId = null;
  else if (typeof filters.assignedTo === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(filters.assignedTo)) filter.assignedToId = filters.assignedTo;

  const query = typeof filters.query === "string" ? filters.query.trim().slice(0, 80) : "";
  if (query) {
    const pattern = new RegExp(escapeRegex(query), "i");
    filter.$or = [{ reference: pattern }, { "contact.name": pattern }, { "contact.email": pattern }, { "contact.phone": pattern }];
  }

  const collection = await col("inquiries");
  const [docs, total] = await Promise.all([
    collection
      .find(filter, { projection: LIST_PROJECTION })
      .sort(SORTS[filters.sort ?? "newest"])
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .toArray(),
    collection.countDocuments(filter),
  ]);
  return { items: docs.map((doc) => fromDoc(doc) as InquiryListRow), total, page, pageSize: PAGE_SIZE, pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export type InquiryAssignee = { id: string; name: string };

/** Everyone a request is currently assigned to, by name, for the assignee filter. */
export async function listInquiryAssignees(): Promise<InquiryAssignee[]> {
  const groups = await (await col("inquiries"))
    .aggregate<{ _id: string; name: string | null }>([
      { $match: { assignedToId: { $type: "string" } } },
      { $sort: { updatedAt: -1 } },
      { $group: { _id: "$assignedToId", name: { $first: "$assignedToName" } } },
      { $limit: 100 },
    ])
    .toArray();
  return groups.map((group) => ({ id: group._id, name: group.name?.trim() || "Unnamed staff member" })).sort((a, b) => a.name.localeCompare(b.name, "en-NG"));
}

/**
 * The id of a request named by its id or by its reference ("JCR-261203-48213"), or null when
 * it is neither or no such request exists.
 */
export async function findInquiryId(idOrReference: string): Promise<string | null> {
  const value = idOrReference.trim();
  if (OBJECT_ID.test(value)) return value.toLowerCase();
  if (!REFERENCE.test(value)) return null;
  const doc = await (await col("inquiries")).findOne({ reference: value.toUpperCase() }, { projection: { _id: 1 } });
  return doc ? doc._id.toHexString() : null;
}
