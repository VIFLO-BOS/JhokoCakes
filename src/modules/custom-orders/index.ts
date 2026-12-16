import "server-only";
import { MongoServerError } from "mongodb";
import type { Filter } from "mongodb";
import { addDays, compareDateKeys, dateKeyAt, formatDateKey, isDateKey } from "@/lib/dates";
import { normalisePhone } from "@/lib/phone";
import { AppError, errors, type FieldErrors } from "@/lib/result";
import { truncate } from "@/lib/utils";
import { fromDoc, type Doc } from "@/server/db/collections";
import { col, escapeRegex, newId, toObjectId } from "@/server/db/mongo";
import { env } from "@/server/env";
import { logger } from "@/server/logger";
import { arePendingUploads, claimUploads, privateImageUrl } from "@/server/media";
import { emailEvent, enqueueNow, outboxEvent, staffEmailEvent, type OutboxEventInput } from "@/server/outbox/enqueue";
import { derivedToken, makeReference, safeEqual, sha256, shortId, verifyDerivedToken } from "@/server/request";
import type { Paginated } from "@/modules/catalog/types";
import { getProductBySlug, listOptionTemplates } from "@/modules/catalog";
import { getOrderByAccess, trackingToken } from "@/modules/orders";
import { getProfile } from "@/modules/customers";
import { getSettings } from "@/modules/settings";
import type { TaxSettings } from "@/modules/settings/types";
import { getQuotationByLink, getQuotationForInquiry, getSentQuotationForInquiry, listQuotationRevisions, quotePath } from "@/modules/custom-orders/quotations";
import {
  CAKE_TYPE_LABELS,
  EVENT_TYPES,
  EVENT_TYPE_LABELS,
  INQUIRY_STATUSES,
  INQUIRY_TRANSITIONS,
  inquiryInputSchema,
  type EventType,
  type Inquiry,
  type InquiryMessage,
  type InquiryStatus,
  type QuotationInput,
  type QuotationView,
} from "@/modules/custom-orders/types";

export * from "@/modules/custom-orders/types";

/**
 * Custom order inquiries (ARCHITECTURE §11): the customer's brief, their photos and the
 * conversation with staff, held in MongoDB. Quotations and the orders they become live in
 * PostgreSQL (see quotations.ts).
 */

/** Most messages kept on one inquiry. Older ones drop off the front. */
const MAX_MESSAGES = 200;
const MAX_MESSAGE_LENGTH = 3000;
const MAX_INTERNAL_NOTE_LENGTH = 4000;
/** Requests further ahead than this are almost certainly a mistyped year. */
const MAX_DAYS_AHEAD = 3 * 366;
const LIST_PAGE_SIZE = 20;

/** Statuses in which a request still needs someone's attention. */
export const OPEN_INQUIRY_STATUSES: readonly InquiryStatus[] = ["new", "in_review", "awaiting_customer", "quoted", "accepted"];

// ─────────────────────────────── Private links ───────────────────────────────

/** The private page where a customer views and replies to their request without signing in. */
export function inquiryPath(id: string): string {
  return `/custom-order/request/${id}?t=${derivedToken("inquiry", id)}`;
}

function adminInquiryUrl(id: string): string {
  return `${env.NEXT_PUBLIC_SITE_URL}/admin/custom-orders/${id}`;
}

// ─────────────────────────────── Shapes ───────────────────────────────

/** What a customer may see of their own request. */
export type CustomerInquiry = Omit<Inquiry, "internalNote" | "accessTokenHash" | "assignedToId" | "assignedToName">;

export type InquiryListRow = Pick<
  Inquiry,
  "id" | "reference" | "contact" | "eventType" | "cakeType" | "eventDate" | "eventTime" | "budgetMin" | "budgetMax" | "fulfilmentMethod" | "status" | "assignedToId" | "assignedToName" | "createdAt" | "updatedAt"
>;

export type CustomerInquiryRow = Pick<Inquiry, "id" | "reference" | "eventType" | "cakeType" | "eventDate" | "status" | "createdAt">;

export type StaffInquiryFilters = {
  /** One status, "open" for everything still in progress, or "all". */
  status?: InquiryStatus | "open" | "all";
  /** Matches the reference, the customer's name or their email. */
  query?: string;
  /** A staff account id, or "unassigned". */
  assignedTo?: string;
  page?: number;
};

/** A private photo ready to show: short-lived signed URLs at two sizes. */
export type InquiryImageView = { thumbUrl: string; fullUrl: string; width: number; height: number };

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

function toInquiry(doc: Doc<Inquiry>): Inquiry {
  return fromDoc(doc) as Inquiry;
}

function isDuplicateKey(error: unknown): boolean {
  return error instanceof MongoServerError && error.code === 11000;
}

// ─────────────────────────────── Creating ───────────────────────────────

export type CreatedInquiry = { id: string; reference: string; path: string };

/**
 * Stores a request from the Custom Order Studio form and tells the customer and staff about it.
 * `input` is whatever the browser sent: it is validated here.
 */
export async function createInquiry(input: unknown, user: { id: string } | null): Promise<CreatedInquiry> {
  const today = dateKeyAt(new Date());

  // A filled honeypot is a bot. Answer exactly as a real submission would, and keep nothing.
  const honeypot = typeof input === "object" && input !== null ? (input as { company?: unknown }).company : undefined;
  if (typeof honeypot === "string" ? honeypot.trim() !== "" : honeypot !== undefined && honeypot !== null) {
    const fakeId = newId().toHexString();
    return { id: fakeId, reference: makeReference("JCR", today), path: inquiryPath(fakeId) };
  }

  const parsed = inquiryInputSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: FieldErrors = {};
    for (const issue of parsed.error.issues) (fieldErrors[issue.path.length ? issue.path.join(".") : "_form"] ??= []).push(issue.message);
    throw errors.invalid("Please check the highlighted fields.", fieldErrors);
  }
  const data = parsed.data;

  const phone = normalisePhone(data.phone);
  if (!phone) throw errors.invalid("Please check your phone number.", { phone: ["Enter a valid phone number, for example 0803 123 4567."] });

  if (!isDateKey(data.eventDate)) throw errors.invalid("Please check the date of your event.", { eventDate: ["Choose the date of your event."] });
  const { customOrderMinNoticeDays } = await getSettings("orderPreparation");
  const earliest = addDays(today, customOrderMinNoticeDays);
  if (compareDateKeys(data.eventDate, earliest) < 0) {
    const message =
      customOrderMinNoticeDays > 0
        ? `Custom cakes need at least ${customOrderMinNoticeDays} day${customOrderMinNoticeDays === 1 ? "" : "s"} of notice, so the earliest date we can take is ${formatDateKey(earliest)}. If your celebration is sooner, please contact us directly and we will do our best to help.`
        : "That date has already passed. Please choose the date of your event.";
    throw new AppError("too_soon", message, { fieldErrors: { eventDate: [message] }, status: 422 });
  }
  if (compareDateKeys(data.eventDate, addDays(today, MAX_DAYS_AHEAD)) > 0) {
    throw errors.invalid("Please check the date of your event.", { eventDate: ["That date is more than three years away. Please check the year."] });
  }

  // Only photos this server verified for inquiries, and nobody has attached elsewhere, may be attached.
  const uniqueImages = data.images.filter((image, index, all) => all.findIndex((other) => other.publicId === image.publicId) === index);
  const publicIds = uniqueImages.map((image) => image.publicId);
  if (!(await arePendingUploads(publicIds, "inquiry"))) {
    throw errors.invalid("We could not verify one of your photos.", { images: ["One of your photos could not be verified. Please remove it and add it again."] });
  }
  // Where each photo is stored comes from our own upload record, never from the browser.
  const pending = publicIds.length ? await (await col("pendingUploads")).find({ publicId: { $in: publicIds } }, { projection: { publicId: 1, provider: 1 } }).toArray() : [];
  const providerOf = new Map(pending.map((upload) => [upload.publicId, upload.provider]));
  const images = uniqueImages.map((image) => ({ ...image, provider: providerOf.get(image.publicId) ?? image.provider }));

  const now = new Date();
  const _id = newId();
  const id = _id.toHexString();
  const collection = await col("inquiries");
  const doc: Omit<Doc<Inquiry>, "reference"> = {
    _id,
    userId: user?.id ?? null,
    accessTokenHash: sha256(derivedToken("inquiry", id)),
    contact: { name: data.name, email: data.email.trim().toLowerCase(), phone, preferredContact: data.preferredContact },
    eventType: data.eventType,
    cakeType: data.cakeType,
    servings: data.servings,
    tiers: data.tiers,
    flavours: data.flavours,
    designDescription: data.designDescription,
    colours: data.colours,
    customText: data.customText,
    images,
    eventDate: data.eventDate,
    eventTime: data.eventTime,
    budgetMin: data.budgetMin,
    budgetMax: data.budgetMax,
    fulfilmentMethod: data.fulfilmentMethod,
    deliveryArea: data.fulfilmentMethod === "DELIVERY" ? data.deliveryArea : "",
    specialInstructions: data.specialInstructions,
    status: "new",
    assignedToId: null,
    assignedToName: null,
    messages: [{ id: shortId(12), from: "system", authorName: "Jhoko Cakes", body: "Request received. We will reply here with any questions or a quotation.", createdAt: now }],
    quotationId: null,
    orderId: null,
    internalNote: "",
    createdAt: now,
    updatedAt: now,
  };

  let reference: string | null = null;
  for (let attempt = 0; attempt < 5 && !reference; attempt += 1) {
    const candidate = makeReference("JCR", today);
    try {
      await collection.insertOne({ ...doc, reference: candidate });
      reference = candidate;
    } catch (error) {
      if (!isDuplicateKey(error)) throw error;
    }
  }
  if (!reference) throw new AppError("server_error", "We could not save your request. Please try again.");

  // From here the request is saved: nothing below may turn that into a failure the customer would retry.
  try {
    await claimUploads(publicIds);
  } catch (error) {
    logger.error("inquiry.claim_uploads_failed", { inquiryId: id, count: publicIds.length, error });
  }

  const eventDate = formatDateKey(data.eventDate);
  const meta = { aggregateType: "inquiry", aggregateId: id };
  const events: OutboxEventInput[] = [
    emailEvent("inquiry-received", doc.contact.email, { name: data.name, reference, eventDate, url: `${env.NEXT_PUBLIC_SITE_URL}${inquiryPath(id)}` }, { ...meta, dedupeKey: `email.inquiry_received:${id}` }),
    staffEmailEvent(
      "staff-new-inquiry",
      { reference, name: data.name, eventType: EVENT_TYPE_LABELS[data.eventType], eventDate, adminUrl: adminInquiryUrl(id) },
      { ...meta, dedupeKey: `staff.new_inquiry:${id}`, setting: "newInquiry" },
    ),
  ];
  if (user) {
    events.push(
      outboxEvent(
        "notify.user",
        { userId: user.id, type: "inquiry", title: "We have your custom cake request", body: `Request ${reference} is with our cake artists. We will reply with questions or a quotation.`, href: `/account/custom-orders/${id}` },
        { ...meta, dedupeKey: `notify.inquiry_received:${id}` },
      ),
    );
  }
  try {
    await enqueueNow(events);
  } catch (error) {
    logger.error("inquiry.enqueue_failed", { inquiryId: id, reference, error });
  }

  return { id, reference, path: inquiryPath(id) };
}

// ─────────────────────────────── Reading ───────────────────────────────

/** Any request, with staff-only detail. The caller must already have checked the staff permission. */
export async function getInquiryForStaff(id: string): Promise<Inquiry | null> {
  const objectId = toObjectId(id);
  if (!objectId) return null;
  const doc = await (await col("inquiries")).findOne({ _id: objectId });
  return doc ? toInquiry(doc) : null;
}

export async function listInquiriesForStaff(filters: StaffInquiryFilters = {}): Promise<Paginated<InquiryListRow>> {
  const page = Math.max(1, Math.trunc(filters.page ?? 1) || 1);
  const filter: Filter<Doc<Inquiry>> = {};

  if (filters.status === "open") filter.status = { $in: [...OPEN_INQUIRY_STATUSES] };
  else if (filters.status && filters.status !== "all" && (INQUIRY_STATUSES as readonly string[]).includes(filters.status)) filter.status = filters.status;

  if (filters.assignedTo === "unassigned") filter.assignedToId = null;
  else if (typeof filters.assignedTo === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(filters.assignedTo)) filter.assignedToId = filters.assignedTo;

  const query = typeof filters.query === "string" ? filters.query.trim().slice(0, 80) : "";
  if (query) {
    const pattern = new RegExp(escapeRegex(query), "i");
    filter.$or = [{ reference: pattern }, { "contact.name": pattern }, { "contact.email": pattern }];
  }

  const collection = await col("inquiries");
  const [docs, total] = await Promise.all([
    collection
      .find(filter, { projection: LIST_PROJECTION })
      .sort({ createdAt: -1 })
      .skip((page - 1) * LIST_PAGE_SIZE)
      .limit(LIST_PAGE_SIZE)
      .toArray(),
    collection.countDocuments(filter),
  ]);
  return { items: docs.map((doc) => fromDoc(doc) as InquiryListRow), total, page, pageSize: LIST_PAGE_SIZE, pageCount: Math.max(1, Math.ceil(total / LIST_PAGE_SIZE)) };
}

/**
 * A request for the customer it belongs to: allowed for the account that made it, or for anyone
 * holding its private link token. Staff-only fields are removed.
 */
export async function getInquiryForCustomer(id: string, access: { userId: string | null; token: string | null | undefined }): Promise<CustomerInquiry | null> {
  const objectId = toObjectId(id);
  if (!objectId) return null;
  const doc = await (await col("inquiries")).findOne({ _id: objectId });
  if (!doc) return null;

  const owns = Boolean(access.userId && doc.userId === access.userId);
  const token = typeof access.token === "string" && access.token.length <= 100 ? access.token : null;
  const holdsToken = token !== null && (verifyDerivedToken("inquiry", id, token) || safeEqual(sha256(token), doc.accessTokenHash));
  if (!owns && !holdsToken) return null;

  const { internalNote: _internalNote, accessTokenHash: _accessTokenHash, assignedToId: _assignedToId, assignedToName: _assignedToName, ...rest } = toInquiry(doc);
  return rest;
}

export async function listInquiriesForCustomer(userId: string): Promise<CustomerInquiryRow[]> {
  const docs = await (await col("inquiries"))
    .find({ userId }, { projection: { reference: 1, eventType: 1, cakeType: 1, eventDate: 1, status: 1, createdAt: 1 } })
    .sort({ createdAt: -1 })
    .limit(100)
    .toArray();
  return docs.map((doc) => fromDoc(doc) as CustomerInquiryRow);
}

export async function countInquiriesByStatus(): Promise<Record<InquiryStatus, number>> {
  const counts = Object.fromEntries(INQUIRY_STATUSES.map((status) => [status, 0])) as Record<InquiryStatus, number>;
  const groups = await (await col("inquiries")).aggregate<{ _id: string; count: number }>([{ $group: { _id: "$status", count: { $sum: 1 } } }]).toArray();
  for (const group of groups) {
    if ((INQUIRY_STATUSES as readonly string[]).includes(group._id)) counts[group._id as InquiryStatus] = group.count;
  }
  return counts;
}

/**
 * Signed URLs for a request's private photos (ARCHITECTURE §13.3).
 * The caller must already have checked that the viewer may see the request.
 */
export function inquiryImageViews(images: Inquiry["images"]): InquiryImageView[] {
  return images.map((image) => ({ thumbUrl: privateImageUrl(image, 320), fullUrl: privateImageUrl(image, 1280), width: image.width, height: image.height }));
}

// ─────────────────────────────── Conversation ───────────────────────────────

export type NewInquiryMessage = { from: "customer" | "staff"; authorName: string; body: string };

/**
 * Adds a message to the conversation and tells the other side by email.
 * The caller must already have checked that the author may write to this request.
 */
export async function addInquiryMessage(id: string, input: NewInquiryMessage): Promise<{ message: InquiryMessage; status: InquiryStatus }> {
  const objectId = toObjectId(id);
  if (!objectId) throw errors.notFound("That request");
  const body = typeof input.body === "string" ? input.body.trim() : "";
  if (!body) throw errors.invalid("Write a message first.", { body: ["Write a message first."] });
  if (body.length > MAX_MESSAGE_LENGTH) throw errors.invalid("That message is too long.", { body: [`Keep your message under ${MAX_MESSAGE_LENGTH.toLocaleString("en-NG")} characters.`] });

  const collection = await col("inquiries");
  const now = new Date();
  const message: InquiryMessage = { id: shortId(12), from: input.from, authorName: input.authorName.trim().slice(0, 80) || (input.from === "staff" ? "Jhoko Cakes" : "Customer"), body, createdAt: now };

  const inquiry = await collection.findOneAndUpdate({ _id: objectId }, { $push: { messages: { $each: [message], $slice: -MAX_MESSAGES } }, $set: { updatedAt: now } }, { returnDocument: "after" });
  if (!inquiry) throw errors.notFound("That request");

  // A reply hands the conversation to the other side. Each move only applies from the statuses named.
  let status = inquiry.status;
  const move: { from: InquiryStatus[]; to: InquiryStatus } = input.from === "staff" ? { from: ["new", "in_review"], to: "awaiting_customer" } : { from: ["awaiting_customer"], to: "in_review" };
  if (move.from.includes(status)) {
    const moved = await collection.updateOne({ _id: objectId, status: { $in: move.from } }, { $set: { status: move.to, updatedAt: now } });
    if (moved.modifiedCount > 0) status = move.to;
  }

  const meta = { aggregateType: "inquiry", aggregateId: id };
  const events: OutboxEventInput[] = [];
  if (input.from === "staff") {
    events.push(
      emailEvent(
        "inquiry-message",
        inquiry.contact.email,
        { name: inquiry.contact.name, reference: inquiry.reference, message: body, from: message.authorName, url: `${env.NEXT_PUBLIC_SITE_URL}${inquiryPath(id)}` },
        { ...meta, dedupeKey: `email.inquiry_message:${id}:${message.id}` },
      ),
    );
    if (inquiry.userId) {
      events.push(
        outboxEvent(
          "notify.user",
          { userId: inquiry.userId, type: "inquiry", title: "New message about your custom cake", body: `${message.authorName} replied about request ${inquiry.reference}.`, href: `/account/custom-orders/${id}` },
          { ...meta, dedupeKey: `notify.inquiry_message:${id}:${message.id}` },
        ),
      );
    }
  } else {
    events.push(
      staffEmailEvent(
        "inquiry-message",
        { name: "team", reference: inquiry.reference, message: body, from: inquiry.contact.name, url: adminInquiryUrl(id) },
        { ...meta, dedupeKey: `staff.inquiry_message:${id}:${message.id}`, setting: "newInquiry" },
      ),
    );
  }
  try {
    await enqueueNow(events);
  } catch (error) {
    // The message is saved and visible on the request; only the email is lost.
    logger.error("inquiry.enqueue_failed", { inquiryId: id, messageId: message.id, error });
  }

  return { message, status };
}

// ─────────────────────────────── Staff changes ───────────────────────────────

/** Moves a request to another status by hand. Only the moves in INQUIRY_TRANSITIONS are allowed. */
export async function setInquiryStatus(id: string, to: InquiryStatus): Promise<{ from: InquiryStatus; to: InquiryStatus }> {
  const objectId = toObjectId(id);
  if (!objectId) throw errors.notFound("That request");
  const collection = await col("inquiries");
  const inquiry = await collection.findOne({ _id: objectId }, { projection: { status: 1 } });
  if (!inquiry) throw errors.notFound("That request");
  const from = inquiry.status;
  if (from === to) return { from, to };
  if (!INQUIRY_TRANSITIONS[from].includes(to)) throw errors.conflict("This request cannot be moved to that status from where it is now.");

  // Guarded by the status we read, so two people changing it at once cannot both win.
  const result = await collection.updateOne({ _id: objectId, status: from }, { $set: { status: to, updatedAt: new Date() } });
  if (result.matchedCount === 0) throw errors.conflict("This request was just updated by someone else. Refresh the page and try again.");
  return { from, to };
}

export async function assignInquiry(id: string, staff: { id: string; name: string } | null): Promise<void> {
  const objectId = toObjectId(id);
  if (!objectId) throw errors.notFound("That request");
  const result = await (await col("inquiries")).updateOne({ _id: objectId }, { $set: { assignedToId: staff?.id ?? null, assignedToName: staff ? staff.name.trim().slice(0, 80) : null, updatedAt: new Date() } });
  if (result.matchedCount === 0) throw errors.notFound("That request");
}

export async function setInquiryInternalNote(id: string, text: string): Promise<void> {
  const objectId = toObjectId(id);
  if (!objectId) throw errors.notFound("That request");
  const note = text.trim();
  if (note.length > MAX_INTERNAL_NOTE_LENGTH) throw errors.invalid("That note is too long.", { note: [`Keep the note under ${MAX_INTERNAL_NOTE_LENGTH.toLocaleString("en-NG")} characters.`] });
  const result = await (await col("inquiries")).updateOne({ _id: objectId }, { $set: { internalNote: note, updatedAt: new Date() } });
  if (result.matchedCount === 0) throw errors.notFound("That request");
}

// ─────────────────────────────── Supporting reads for the pages ───────────────────────────────

/** The bakery's phone, WhatsApp and email. Null while the business details are still the seeded samples. */
export type BakeryContact = { phone: string; whatsapp: string; email: string };

export async function getBakeryContact(): Promise<BakeryContact | null> {
  try {
    const business = await getSettings("business");
    if (business.isPlaceholder || (!business.phone && !business.whatsapp && !business.email)) return null;
    return { phone: business.phone, whatsapp: business.whatsapp, email: business.email };
  } catch (error) {
    logger.warn("inquiry.contact_lookup_failed", { error });
    return null;
  }
}

/** What the request form starts with. */
export type RequestFormDefaults = { name: string; email: string; phone: string; eventType?: EventType; designDescription: string };

export type RequestFormSetup = {
  defaults: RequestFormDefaults;
  /** Earliest event date the bakery accepts, "YYYY-MM-DD". */
  earliestDate: string;
  latestDate: string;
  minNoticeDays: number;
  flavourSuggestions: string[];
  /** The product the customer came from (`?product=`), when it exists. */
  productName: string | null;
  contact: BakeryContact | null;
};

/**
 * Everything the Custom Order Studio form needs: the notice period, flavour suggestions, and
 * prefills from `?product=`, `?event=` and the signed-in customer's account.
 */
export async function getRequestFormSetup(options: { productSlug?: string; eventType?: string; user: { id: string; name: string; email: string } | null }): Promise<RequestFormSetup> {
  const today = dateKeyAt(new Date());
  const slug = typeof options.productSlug === "string" && /^[a-z0-9-]{1,80}$/.test(options.productSlug) ? options.productSlug : null;
  const [preparation, flavourSuggestions, contact, product, profile] = await Promise.all([
    getSettings("orderPreparation"),
    listFlavourSuggestions(),
    getBakeryContact(),
    slug ? getProductBySlug(slug).catch(() => null) : null,
    options.user ? getProfile(options.user.id).catch(() => null) : null,
  ]);
  const productName = product?.product.name ?? null;
  const eventType = (EVENT_TYPES as readonly string[]).includes(options.eventType ?? "") ? (options.eventType as EventType) : undefined;
  return {
    defaults: {
      name: options.user?.name ?? "",
      email: options.user?.email ?? "",
      phone: profile?.phone ?? "",
      eventType,
      designDescription: productName ? `Inspired by your ${productName}. ` : "",
    },
    earliestDate: addDays(today, preparation.customOrderMinNoticeDays),
    latestDate: addDays(today, MAX_DAYS_AHEAD),
    minNoticeDays: preparation.customOrderMinNoticeDays,
    flavourSuggestions,
    productName,
    contact,
  };
}

/** A sent quotation as the customer's request page summarises it. */
export type CustomerQuoteSummary = {
  quoteNumber: string;
  version: number;
  status: QuotationView["status"];
  isOpen: boolean;
  total: number;
  depositAmount: number;
  /** "YYYY-MM-DD", the last day it can be accepted. */
  validUntil: string;
  /** The private quotation page. */
  path: string;
};

export type CustomerInquiryDetail = {
  inquiry: CustomerInquiry;
  images: InquiryImageView[];
  /** Only once a quotation has been sent: drafts are never shown to customers. */
  quote: CustomerQuoteSummary | null;
  order: ConvertedOrderSummary | null;
  contact: BakeryContact | null;
};

/**
 * A request with everything its customer page shows, or null when the viewer may not see it
 * (the same rule as `getInquiryForCustomer`: the account that made it, or the private link).
 */
export async function getCustomerInquiryDetail(id: string, access: { userId: string | null; token: string | null | undefined }): Promise<CustomerInquiryDetail | null> {
  const inquiry = await getInquiryForCustomer(id, access);
  if (!inquiry) return null;
  // What the customer was sent: while a revision is in draft, its unsent figures stay with staff.
  const [quotation, contact] = await Promise.all([getSentQuotationForInquiry(inquiry.id), getBakeryContact()]);
  const quote: CustomerQuoteSummary | null = quotation
    ? {
        quoteNumber: quotation.quoteNumber,
        version: quotation.version,
        status: quotation.status,
        isOpen: quotation.isOpen,
        total: quotation.total,
        depositAmount: quotation.depositAmount,
        validUntil: dateKeyAt(quotation.validUntil),
        path: quotePath(quotation),
      }
    : null;
  const orderId = quotation?.orderId ?? inquiry.orderId;
  const order = orderId ? await getConvertedOrderSummary(orderId) : null;
  return { inquiry, images: inquiryImageViews(inquiry.images), quote, order, contact };
}

export type QuotationRevisionRow = Awaited<ReturnType<typeof listQuotationRevisions>>[number];

export type StaffInquiryDetail = {
  inquiry: Inquiry;
  images: InquiryImageView[];
  quotation: QuotationView | null;
  revisions: QuotationRevisionRow[];
  /** The link the customer was sent, for sharing by WhatsApp. Null until a quotation is sent. */
  customerQuoteUrl: string | null;
  orderId: string | null;
  /** What the quotation builder starts with: the saved quotation, or a first draft from the request. */
  quoteForm: QuotationInput;
  depositPercent: number;
  tax: Pick<TaxSettings, "mode" | "ratePercent" | "label">;
  today: string;
};

/** "Tiered cake, 3 tiers, serves 120 (Red velvet, Vanilla bean)" — a first quotation line from the request. */
function describeRequestedCake(inquiry: Pick<Inquiry, "cakeType" | "tiers" | "servings" | "flavours">): string {
  const parts = [inquiry.cakeType === "not_sure" ? "Custom cake" : CAKE_TYPE_LABELS[inquiry.cakeType]];
  if (inquiry.tiers) parts.push(`${inquiry.tiers} tier${inquiry.tiers === 1 ? "" : "s"}`);
  if (inquiry.servings) parts.push(`serves ${inquiry.servings}`);
  const flavours = inquiry.flavours.length ? ` (${inquiry.flavours.join(", ")})` : "";
  return truncate(`${parts.join(", ")}${flavours}`, 300);
}

function quotationFormFromInquiry(inquiry: Inquiry, today: string, validityDays: number): QuotationInput {
  // The usual validity period, but never past the day before the celebration.
  const byValidity = addDays(today, validityDays);
  const dayBeforeEvent = addDays(inquiry.eventDate, -1);
  const validUntil = compareDateKeys(dayBeforeEvent, today) >= 0 && compareDateKeys(dayBeforeEvent, byValidity) < 0 ? dayBeforeEvent : byValidity;
  return {
    items: [{ description: describeRequestedCake(inquiry), quantity: 1, unitPrice: 0 }],
    discount: 0,
    deliveryFee: 0,
    depositAmount: 0,
    fulfilmentMethod: inquiry.fulfilmentMethod,
    fulfilmentNote: inquiry.fulfilmentMethod === "DELIVERY" ? inquiry.deliveryArea : "",
    eventDate: inquiry.eventDate,
    eventTime: inquiry.eventTime,
    validUntil,
    customerNote: "",
    internalNote: "",
  };
}

function quotationFormFrom(quotation: QuotationView): QuotationInput {
  return {
    items: quotation.items.map((item) => ({ description: item.description, quantity: item.quantity, unitPrice: item.unitPrice })),
    discount: quotation.discount,
    deliveryFee: quotation.deliveryFee,
    depositAmount: quotation.depositAmount,
    fulfilmentMethod: quotation.fulfilmentMethod,
    fulfilmentNote: quotation.fulfilmentNote,
    eventDate: quotation.eventDate,
    eventTime: quotation.eventTime,
    validUntil: dateKeyAt(quotation.validUntil),
    customerNote: quotation.customerNote,
    internalNote: quotation.internalNote,
  };
}

/** A request with everything the staff page shows. The caller must already have checked `inquiry:read`. */
export async function getStaffInquiryDetail(id: string): Promise<StaffInquiryDetail | null> {
  const inquiry = await getInquiryForStaff(id);
  if (!inquiry) return null;
  const [quotation, payments, tax] = await Promise.all([getQuotationForInquiry(inquiry.id), getSettings("payments"), getSettings("tax")]);
  const revisions = quotation ? await listQuotationRevisions(quotation.id) : [];
  const today = dateKeyAt(new Date());
  return {
    inquiry,
    images: inquiryImageViews(inquiry.images),
    quotation,
    revisions,
    customerQuoteUrl: quotation && quotation.sentAt && quotation.status !== "DRAFT" ? `${env.NEXT_PUBLIC_SITE_URL}${quotePath(quotation)}` : null,
    orderId: quotation?.orderId ?? inquiry.orderId,
    quoteForm: quotation ? quotationFormFrom(quotation) : quotationFormFromInquiry(inquiry, today, payments.quotationValidityDays),
    depositPercent: payments.defaultDepositPercent,
    tax: { mode: tax.mode, ratePercent: tax.ratePercent, label: tax.label },
    today,
  };
}

export type QuotePage =
  | { state: "invalid" }
  | { state: "outdated"; quoteNumber: string; currentPath: string | null; contact: BakeryContact | null }
  | {
      state: "current";
      /** Internal notes are already removed. */
      quotation: QuotationView;
      order: ConvertedOrderSummary | null;
      taxLabel: string;
      /** The private request page, where the customer can message the bakery. */
      conversationPath: string;
      contact: BakeryContact | null;
    };

/** Everything the private quotation page shows for a link token (ARCHITECTURE §11.1 steps 3–5). */
export async function getQuotePage(token: string): Promise<QuotePage> {
  const link = await getQuotationByLink(token);
  if (link.state === "invalid") return link;
  const contact = await getBakeryContact();
  if (link.state === "outdated") return { state: "outdated", quoteNumber: link.quoteNumber, currentPath: link.currentPath, contact };
  const quotation = link.quotation;
  const [order, tax] = await Promise.all([quotation.orderId ? getConvertedOrderSummary(quotation.orderId) : null, getSettings("tax")]);
  return { state: "current", quotation, order, taxLabel: tax.label, conversationPath: inquiryPath(quotation.inquiryId), contact };
}

/** Flavours the bakery already offers on its cakes, to suggest on the request form. */
export async function listFlavourSuggestions(): Promise<string[]> {
  try {
    const templates = await listOptionTemplates();
    const labels = templates
      .filter((template) => template.group.key === "flavour")
      .flatMap((template) => template.group.choices.filter((choice) => choice.isActive).map((choice) => choice.label));
    return [...new Set(labels)].slice(0, 10);
  } catch (error) {
    logger.warn("inquiry.flavour_suggestions_failed", { error });
    return [];
  }
}

export type ConvertedOrderSummary = { id: string; orderNumber: string; status: string; statusLabel: string; total: number; amountPaid: number; amountDueNow: number; payPath: string; trackPath: string };

/**
 * The order a quotation became, for the customer who accepted it. The caller must already have
 * checked the viewer's right to the request or the quotation the order came from.
 */
export async function getConvertedOrderSummary(orderId: string): Promise<ConvertedOrderSummary | null> {
  const order = await getOrderByAccess({ orderId }, { userId: null, token: trackingToken(orderId) });
  if (!order) return null;
  return { id: order.id, orderNumber: order.orderNumber, status: order.status, statusLabel: order.statusLabel, total: order.total, amountPaid: order.amountPaid, amountDueNow: order.amountDueNow, payPath: order.payPath, trackPath: order.trackPath };
}
