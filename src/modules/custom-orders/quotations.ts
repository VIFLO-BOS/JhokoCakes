import "server-only";
import { randomUUID } from "node:crypto";
import type { Prisma as PrismaTypes } from "@prisma/client";
import { dateKeyAt, dateKeyToDbDate, dbDateToDateKey, formatDateKey, formatMinutes, instantOf, isDateKey, parseTimeOfDay } from "@/lib/dates";
import { MAX_AMOUNT_KOBO, percentOf } from "@/lib/money";
import { AppError, errors } from "@/lib/result";
import { col, toObjectId } from "@/server/db/mongo";
import { isUniqueViolation, prisma } from "@/server/db/prisma";
import { env } from "@/server/env";
import { logger } from "@/server/logger";
import { emailEvent, enqueue, outboxEvent, staffEmailEvent, type OutboxEventInput } from "@/server/outbox/enqueue";
import { derivedToken, makeReference, safeEqual, shortId } from "@/server/request";
import { payPath, type Actor, type PricingSnapshot } from "@/modules/orders";
import { getSettingsFresh } from "@/modules/settings";
import { quotationInputSchema, type InquiryStatus, type QuotationInput, type QuotationView } from "@/modules/custom-orders/types";

/**
 * Quotations (ARCHITECTURE §11): priced, versioned offers for custom work, held in PostgreSQL.
 * Accepting one converts it into an order in a single transaction.
 */

const QUOTE_INCLUDE = { items: { orderBy: { position: "asc" } } } satisfies PrismaTypes.QuotationInclude;
type QuoteRow = PrismaTypes.QuotationGetPayload<{ include: typeof QUOTE_INCLUDE }>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** How long a customer has to pay the deposit after accepting. */
const DEPOSIT_WINDOW_MS = 48 * 60 * 60 * 1000;

// ─────────────────────────────── Private links ───────────────────────────────

/** The link token for one version of a quotation: "<id>.<version>.<signature>". */
export function quotationLinkToken(quotation: { id: string; version: number }): string {
  return `${quotation.id}.${quotation.version}.${derivedToken("quotation", `${quotation.id}:${quotation.version}`)}`;
}

export function quotePath(quotation: { id: string; version: number }): string {
  return `/quote/${quotationLinkToken(quotation)}`;
}

function parseLinkToken(token: string): { id: string; version: number } | null {
  const [id, versionText, signature, ...rest] = token.split(".");
  if (!id || !versionText || !signature || rest.length > 0 || !UUID.test(id) || !/^\d{1,4}$/.test(versionText)) return null;
  const version = Number(versionText);
  if (!safeEqual(derivedToken("quotation", `${id}:${version}`), signature)) return null;
  return { id, version };
}

// ─────────────────────────────── Views ───────────────────────────────

export function toQuotationView(row: QuoteRow, now: Date = new Date()): QuotationView {
  return {
    id: row.id,
    quoteNumber: row.quoteNumber,
    inquiryId: row.inquiryRef,
    status: row.status,
    version: row.version,
    customerName: row.customerName,
    customerEmail: row.customerEmail,
    customerPhone: row.customerPhone,
    items: row.items.map((item) => ({ id: item.id, description: item.description, quantity: item.quantity, unitPrice: item.unitPrice, lineTotal: item.lineTotal })),
    subtotal: row.subtotal,
    discount: row.discount,
    deliveryFee: row.deliveryFee,
    tax: row.tax,
    total: row.total,
    depositAmount: row.depositAmount,
    fulfilmentMethod: row.fulfilmentMethod,
    fulfilmentNote: row.fulfilmentNote ?? "",
    eventDate: dbDateToDateKey(row.eventDate),
    eventTime: row.eventTime ?? "",
    validUntil: row.validUntil,
    customerNote: row.customerNote ?? "",
    internalNote: row.internalNote ?? "",
    orderId: row.orderId,
    sentAt: row.sentAt,
    respondedAt: row.respondedAt,
    declineReason: row.declineReason,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    isOpen: row.status === "SENT" && row.validUntil > now,
  };
}

/** Exactly what was sent for one version, stored on its revision by `sendQuotation`. */
type SentSnapshot = {
  items: { description: string; quantity: number; unitPrice: number; lineTotal: number }[];
  subtotal: number;
  discount: number;
  deliveryFee: number;
  tax: number;
  total: number;
  depositAmount: number;
  eventDate: string;
  eventTime: string | null;
  validUntil: string;
  customerNote: string | null;
  fulfilmentMethod: QuotationView["fulfilmentMethod"];
  fulfilmentNote: string | null;
};

/**
 * A quotation as its customer received it: the figures, dates and note of the revision sent for
 * its current version, with the quotation's live status. Null when that version was never sent.
 * Editing a sent quotation changes the row (back in draft) but never what the customer was sent.
 */
async function customerView(row: QuoteRow, now: Date = new Date()): Promise<QuotationView | null> {
  const revision = await prisma.quotationRevision.findUnique({ where: { quotationId_version: { quotationId: row.id, version: row.version } }, select: { snapshot: true } });
  if (!revision) return null;
  const sent = revision.snapshot as unknown as SentSnapshot;
  const validUntil = new Date(sent.validUntil);
  return {
    ...toQuotationView(row, now),
    items: sent.items.map((item, index) => ({ id: `${row.id}:${row.version}:${index}`, description: item.description, quantity: item.quantity, unitPrice: item.unitPrice, lineTotal: item.lineTotal })),
    subtotal: sent.subtotal,
    discount: sent.discount,
    deliveryFee: sent.deliveryFee,
    tax: sent.tax,
    total: sent.total,
    depositAmount: sent.depositAmount,
    fulfilmentMethod: sent.fulfilmentMethod,
    fulfilmentNote: sent.fulfilmentNote ?? "",
    eventDate: sent.eventDate,
    eventTime: sent.eventTime ?? "",
    validUntil,
    customerNote: sent.customerNote ?? "",
    // Customers never see internal notes.
    internalNote: "",
    isOpen: row.status === "SENT" && validUntil > now,
  };
}

export async function getQuotation(id: string): Promise<QuotationView | null> {
  if (!UUID.test(id)) return null;
  const row = await prisma.quotation.findUnique({ where: { id }, include: QUOTE_INCLUDE });
  return row ? toQuotationView(row) : null;
}

/** The current quotation for an inquiry, if one has been started. */
export async function getQuotationForInquiry(inquiryId: string): Promise<QuotationView | null> {
  const row = await prisma.quotation.findFirst({ where: { inquiryRef: inquiryId }, orderBy: { createdAt: "desc" }, include: QUOTE_INCLUDE });
  return row ? toQuotationView(row) : null;
}

/** The current quotation for an inquiry as its customer last received it (see `customerView`), or null before it is first sent. */
export async function getSentQuotationForInquiry(inquiryId: string): Promise<QuotationView | null> {
  const row = await prisma.quotation.findFirst({ where: { inquiryRef: inquiryId }, orderBy: { createdAt: "desc" }, include: QUOTE_INCLUDE });
  return row ? customerView(row) : null;
}

export async function listQuotationRevisions(quotationId: string): Promise<{ version: number; note: string | null; createdByName: string | null; createdAt: Date; total: number }[]> {
  const rows = await prisma.quotationRevision.findMany({ where: { quotationId }, orderBy: { version: "desc" } });
  return rows.map((row) => ({ version: row.version, note: row.note, createdByName: row.createdByName, createdAt: row.createdAt, total: Number((row.snapshot as { total?: number } | null)?.total ?? 0) }));
}

export async function countOpenQuotations(): Promise<number> {
  return prisma.quotation.count({ where: { status: "SENT", validUntil: { gt: new Date() } } });
}

export type QuotationLink =
  | { state: "invalid" }
  /** The link is genuine but for an earlier version: point the customer at the current one. */
  | { state: "outdated"; currentPath: string | null; quoteNumber: string }
  | { state: "current"; quotation: QuotationView; payPath: string | null };

/** Resolves a private quotation link (ARCHITECTURE §11.1 step 4). */
export async function getQuotationByLink(token: string): Promise<QuotationLink> {
  const parsed = parseLinkToken(token);
  if (!parsed) return { state: "invalid" };
  const row = await prisma.quotation.findUnique({ where: { id: parsed.id }, include: QUOTE_INCLUDE });
  if (!row) return { state: "invalid" };
  if (parsed.version !== row.version) {
    // While a revision is being prepared there is no current offer to point to.
    return { state: "outdated", quoteNumber: row.quoteNumber, currentPath: row.status === "DRAFT" ? null : quotePath(row) };
  }
  // While a sent quotation is being revised (back in draft) this is still what the customer was sent.
  const view = await customerView(row);
  if (!view) return { state: "invalid" };
  return { state: "current", quotation: view, payPath: row.orderId ? payPath({ id: row.orderId }) : null };
}

// ─────────────────────────────── Inquiry side (MongoDB) ───────────────────────────────

async function touchInquiry(inquiryId: string, update: { status?: InquiryStatus; quotationId?: string; orderId?: string; systemMessage?: string }): Promise<void> {
  const objectId = toObjectId(inquiryId);
  if (!objectId) return;
  const set: Record<string, unknown> = { updatedAt: new Date() };
  if (update.status) set.status = update.status;
  if (update.quotationId) set.quotationId = update.quotationId;
  if (update.orderId) set.orderId = update.orderId;
  const push = update.systemMessage ? { messages: { id: shortId(12), from: "system" as const, authorName: "Jhoko Cakes", body: update.systemMessage, createdAt: new Date() } } : null;
  try {
    await (await col("inquiries")).updateOne({ _id: objectId }, { $set: set, ...(push ? { $push: push } : {}) });
  } catch (error) {
    // The quotation in PostgreSQL is the record; the inquiry's status is a convenience and can be repaired.
    logger.error("quotation.inquiry_update_failed", { inquiryId, error });
  }
}

// ─────────────────────────────── Staff: build and send ───────────────────────────────

async function totalsFor(input: QuotationInput) {
  const subtotal = input.items.reduce((total, item) => total + item.quantity * item.unitPrice, 0);
  const taxSettings = await getSettingsFresh("tax");
  const tax = taxSettings.mode === "exclusive" && taxSettings.ratePercent > 0 ? percentOf(subtotal - input.discount, taxSettings.ratePercent) : 0;
  const total = subtotal - input.discount + input.deliveryFee + tax;
  return { subtotal, tax, total };
}

function endOfDay(dateKey: string): Date {
  return new Date(instantOf(dateKey, 0).getTime() + 24 * 60 * 60 * 1000 - 1000);
}

/**
 * Creates or updates the quotation for an inquiry. Editing a quotation that was already sent
 * puts it back into draft: the customer's existing link stops being acceptable until the new
 * version is sent.
 */
export async function saveQuotation(inquiryId: string, input: QuotationInput, actor: Actor): Promise<QuotationView> {
  const data = quotationInputSchema.parse(input);
  if (!isDateKey(data.eventDate) || !isDateKey(data.validUntil)) throw errors.invalid("Check the dates.", { validUntil: ["Choose a valid date."] });
  const inquiryObjectId = toObjectId(inquiryId);
  if (!inquiryObjectId) throw errors.notFound("That request");
  const inquiry = await (await col("inquiries")).findOne({ _id: inquiryObjectId });
  if (!inquiry) throw errors.notFound("That request");

  // The deposit is checked here, not in the schema: it may be up to the total charged, tax included.
  const { subtotal, tax, total } = await totalsFor(data);
  if (total > MAX_AMOUNT_KOBO) throw errors.invalid("The total is too large.", { items: ["The total is too large."] });
  if (data.depositAmount > total) throw errors.invalid("The deposit cannot exceed the total.", { depositAmount: ["The deposit cannot exceed the total."] });

  const fields = {
    subtotal,
    discount: data.discount,
    deliveryFee: data.deliveryFee,
    tax,
    total,
    depositAmount: data.depositAmount,
    fulfilmentMethod: data.fulfilmentMethod,
    fulfilmentNote: data.fulfilmentNote || null,
    eventDate: dateKeyToDbDate(data.eventDate),
    eventTime: data.eventTime || null,
    validUntil: endOfDay(data.validUntil),
    customerNote: data.customerNote || null,
    internalNote: data.internalNote || null,
  };
  const items = data.items.map((item, position) => ({ position, description: item.description, quantity: item.quantity, unitPrice: item.unitPrice, lineTotal: item.quantity * item.unitPrice }));

  const existing = await prisma.quotation.findFirst({ where: { inquiryRef: inquiryId }, orderBy: { createdAt: "desc" } });
  if (existing) {
    if (["CONVERTED", "ACCEPTED"].includes(existing.status)) throw errors.conflict("This quotation has been accepted and can no longer be changed.");
    const row = await prisma.$transaction(async (tx) => {
      await tx.quotationItem.deleteMany({ where: { quotationId: existing.id } });
      return tx.quotation.update({ where: { id: existing.id }, data: { ...fields, status: "DRAFT", declineReason: null, items: { create: items } }, include: QUOTE_INCLUDE });
    });
    return toQuotationView(row);
  }

  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const row = await prisma.quotation.create({
        data: {
          quoteNumber: makeReference("JCQ", dateKeyAt(new Date())),
          inquiryRef: inquiryId,
          userId: inquiry.userId,
          customerName: inquiry.contact.name,
          customerEmail: inquiry.contact.email,
          customerPhone: inquiry.contact.phone,
          ...fields,
          createdById: actor.id,
          createdByName: actor.name,
          items: { create: items },
        },
        include: QUOTE_INCLUDE,
      });
      await touchInquiry(inquiryId, { quotationId: row.id });
      return toQuotationView(row);
    } catch (error) {
      if (!isUniqueViolation(error, "quoteNumber")) throw error;
    }
  }
  throw new AppError("server_error", "We could not create the quotation. Please try again.");
}

/** Sends the quotation to the customer. Stores exactly what was sent as an immutable revision. */
export async function sendQuotation(quotationId: string, actor: Actor, note?: string): Promise<QuotationView> {
  const now = new Date();
  const row = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "quotations" WHERE "id" = ${quotationId}::uuid FOR UPDATE`;
    const quotation = await tx.quotation.findUnique({ where: { id: quotationId }, include: { ...QUOTE_INCLUDE, revisions: { select: { version: true } } } });
    if (!quotation) throw errors.notFound("That quotation");
    if (quotation.status !== "DRAFT") throw errors.conflict("Only a draft quotation can be sent. Edit it first to send a new version.");
    if (quotation.items.length === 0 || quotation.total <= 0) throw new AppError("validation", "Add at least one priced line before sending.");
    if (quotation.depositAmount <= 0) throw new AppError("validation", "Enter the deposit that confirms the order. Use the full total if you want full payment upfront.");
    if (quotation.validUntil <= now) throw new AppError("validation", "The validity date has passed. Choose a later date.");

    // Sent before? Then this is a revision: new version, new link.
    const sentBefore = quotation.revisions.some((revision) => revision.version === quotation.version);
    const version = sentBefore ? quotation.version + 1 : quotation.version;
    const snapshot: SentSnapshot = {
      items: quotation.items.map((item) => ({ description: item.description, quantity: item.quantity, unitPrice: item.unitPrice, lineTotal: item.lineTotal })),
      subtotal: quotation.subtotal,
      discount: quotation.discount,
      deliveryFee: quotation.deliveryFee,
      tax: quotation.tax,
      total: quotation.total,
      depositAmount: quotation.depositAmount,
      eventDate: dbDateToDateKey(quotation.eventDate),
      eventTime: quotation.eventTime,
      validUntil: quotation.validUntil.toISOString(),
      customerNote: quotation.customerNote,
      fulfilmentMethod: quotation.fulfilmentMethod,
      fulfilmentNote: quotation.fulfilmentNote,
    };
    await tx.quotationRevision.create({ data: { quotationId, version, snapshot, note: note?.trim() || null, createdById: actor.id, createdByName: actor.name } });
    const updated = await tx.quotation.update({ where: { id: quotationId }, data: { status: "SENT", version, sentAt: now, respondedAt: null }, include: QUOTE_INCLUDE });

    const url = `${env.NEXT_PUBLIC_SITE_URL}${quotePath(updated)}`;
    const events: OutboxEventInput[] = [
      emailEvent(
        "quotation-sent",
        updated.customerEmail,
        { name: updated.customerName, quoteNumber: updated.quoteNumber, total: updated.total, depositAmount: updated.depositAmount, validUntil: formatDateKey(dateKeyAt(updated.validUntil), "medium"), note: updated.customerNote ?? "", url, revised: sentBefore },
        { aggregateType: "quotation", aggregateId: updated.id, dedupeKey: `email.quotation_sent:${updated.id}:${version}` },
      ),
    ];
    if (updated.userId) {
      events.push(
        outboxEvent(
          "notify.user",
          { userId: updated.userId, type: "quotation", title: sentBefore ? "Your quotation was updated" : "Your quotation is ready", body: `Quotation ${updated.quoteNumber} is ready to view.`, href: quotePath(updated) },
          { aggregateType: "quotation", aggregateId: updated.id, dedupeKey: `notify.quotation_sent:${updated.id}:${version}` },
        ),
      );
    }
    await enqueue(tx, events);
    return updated;
  });
  await touchInquiry(row.inquiryRef, { status: "quoted", quotationId: row.id, systemMessage: row.version > 1 ? `Quotation ${row.quoteNumber} was updated (version ${row.version}).` : `Quotation ${row.quoteNumber} was sent.` });
  return toQuotationView(row);
}

export async function withdrawQuotation(quotationId: string): Promise<QuotationView> {
  const result = await prisma.quotation.updateMany({ where: { id: quotationId, status: { in: ["DRAFT", "SENT", "EXPIRED"] } }, data: { status: "WITHDRAWN" } });
  if (result.count === 0) throw errors.conflict("This quotation can no longer be withdrawn.");
  const row = await prisma.quotation.findUniqueOrThrow({ where: { id: quotationId }, include: QUOTE_INCLUDE });
  await touchInquiry(row.inquiryRef, { status: "in_review", systemMessage: `Quotation ${row.quoteNumber} was withdrawn.` });
  return toQuotationView(row);
}

// ─────────────────────────────── Customer: respond ───────────────────────────────

export type AcceptResult = { orderId: string; orderNumber: string; payPath: string };

/**
 * Accepts the quotation behind a private link and converts it into an order, in one
 * transaction (ARCHITECTURE §11.1 step 5). The order's idempotency key is the quotation id
 * and version, so two clicks or two tabs produce one order.
 */
export async function acceptQuotation(token: string): Promise<AcceptResult> {
  const parsed = parseLinkToken(token);
  if (!parsed) throw errors.notFound("That quotation");
  const now = new Date();
  const idempotencyKey = `quote:${parsed.id}:${parsed.version}`;

  const already = await prisma.order.findUnique({ where: { idempotencyKey }, select: { id: true, orderNumber: true } });
  if (already) return { orderId: already.id, orderNumber: already.orderNumber, payPath: payPath(already) };

  const taxSettings = await getSettingsFresh("tax");
  let result: (AcceptResult & { inquiryRef: string; quoteNumber: string }) | null = null;

  for (let attempt = 0; attempt < 4 && !result; attempt += 1) {
    const orderId = randomUUID();
    const orderNumber = makeReference("JC", dateKeyAt(now));
    try {
      result = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "quotations" WHERE "id" = ${parsed.id}::uuid FOR UPDATE`;
        const quotation = await tx.quotation.findUnique({ where: { id: parsed.id }, include: QUOTE_INCLUDE });
        if (!quotation) throw errors.notFound("That quotation");
        if (quotation.version !== parsed.version) throw new AppError("quotation_outdated", "This quotation has been updated. Please use the link in our latest email.");
        if (quotation.status === "CONVERTED" && quotation.orderId) {
          const order = await tx.order.findUniqueOrThrow({ where: { id: quotation.orderId }, select: { id: true, orderNumber: true } });
          return { orderId: order.id, orderNumber: order.orderNumber, payPath: payPath(order), inquiryRef: quotation.inquiryRef, quoteNumber: quotation.quoteNumber };
        }
        if (quotation.status !== "SENT") throw new AppError("quotation_closed", "This quotation is no longer open. Please contact us and we will prepare a new one.");
        if (quotation.validUntil <= now) throw new AppError("quotation_expired", "This quotation has expired. Please contact us and we will prepare a new one.");

        const minutes = quotation.eventTime ? parseTimeOfDay(quotation.eventTime) : null;
        const eventDate = dbDateToDateKey(quotation.eventDate);
        const depositRequired = quotation.depositAmount < quotation.total ? quotation.depositAmount : null;
        const snapshot: PricingSnapshot = { engine: 1, taxMode: taxSettings.mode, taxRatePercent: taxSettings.ratePercent, taxLabel: quotation.tax > 0 ? `${taxSettings.label} (${taxSettings.ratePercent}%)` : null, stockHold: false };

        const order = await tx.order.create({
          data: {
            id: orderId,
            orderNumber,
            userId: quotation.userId,
            source: "QUOTATION",
            status: "PENDING_PAYMENT",
            paymentStatus: "UNPAID",
            fulfilmentMethod: quotation.fulfilmentMethod,
            customerName: quotation.customerName,
            customerEmail: quotation.customerEmail,
            customerPhone: quotation.customerPhone,
            subtotal: quotation.subtotal,
            discountTotal: quotation.discount,
            deliveryFee: quotation.deliveryFee,
            taxTotal: quotation.tax,
            total: quotation.total,
            depositRequired,
            scheduledDate: quotation.eventDate,
            slotStart: null,
            slotEnd: null,
            slotLabel: minutes !== null ? formatMinutes(minutes) : null,
            scheduledFor: instantOf(eventDate, minutes ?? 0),
            // `notes` is what the customer wrote ("Your notes"). The bakery's note goes on the timeline below.
            notes: null,
            pricingSnapshot: snapshot as unknown as PrismaTypes.InputJsonValue,
            idempotencyKey,
            trackingTokenHash: `order:${orderId}`,
            expiresAt: new Date(now.getTime() + DEPOSIT_WINDOW_MS),
            placedAt: now,
            items: {
              create: quotation.items.map((item) => ({
                position: item.position,
                name: item.description,
                productType: "custom",
                categoryName: "Custom order",
                unitBasePrice: item.unitPrice,
                unitOptionsTotal: 0,
                unitPrice: item.unitPrice,
                quantity: item.quantity,
                lineTotal: item.lineTotal,
                snapshot: { quotationId: quotation.id, quoteNumber: quotation.quoteNumber, version: quotation.version, inquiryRef: quotation.inquiryRef },
              })),
            },
            delivery: {
              create: {
                method: quotation.fulfilmentMethod,
                fee: quotation.deliveryFee,
                recipientName: quotation.customerName,
                recipientPhone: quotation.customerPhone,
                // Custom orders agree their address or collection arrangement in conversation.
                ...(quotation.fulfilmentMethod === "DELIVERY" ? { line1: quotation.fulfilmentNote } : { pickupLocationName: quotation.fulfilmentNote }),
                scheduledDate: quotation.eventDate,
              },
            },
            events: {
              create: [
                { kind: "STATUS_CHANGE", toStatus: "PENDING_PAYMENT", actorType: "CUSTOMER", actorId: quotation.userId, actorName: quotation.customerName, note: `Quotation ${quotation.quoteNumber} accepted.` },
                // Kept for the staff making the cake. The customer still sees it on their quotation.
                ...(quotation.customerNote
                  ? [{ kind: "NOTE" as const, actorType: "SYSTEM" as const, note: `Note to the customer on quotation ${quotation.quoteNumber}: ${quotation.customerNote}`, visibleToCustomer: false }]
                  : []),
              ],
            },
          },
          select: { id: true, orderNumber: true },
        });

        await tx.quotation.update({ where: { id: quotation.id }, data: { status: "CONVERTED", respondedAt: now, orderId: order.id } });

        const site = env.NEXT_PUBLIC_SITE_URL;
        await enqueue(tx, [
          emailEvent(
            "quotation-accepted",
            quotation.customerEmail,
            { name: quotation.customerName, quoteNumber: quotation.quoteNumber, orderNumber: order.orderNumber, depositAmount: depositRequired ?? quotation.total, payUrl: `${site}${payPath(order)}` },
            { aggregateType: "quotation", aggregateId: quotation.id, dedupeKey: `email.quotation_accepted:${quotation.id}` },
          ),
          staffEmailEvent(
            "staff-quotation-response",
            { quoteNumber: quotation.quoteNumber, name: quotation.customerName, accepted: true, reason: "", adminUrl: `${site}/admin/orders/${order.id}` },
            { aggregateType: "quotation", aggregateId: quotation.id, dedupeKey: `staff.quotation_accepted:${quotation.id}`, setting: "newInquiry" },
          ),
          outboxEvent("order.payment_reminder", { orderId: order.id }, { aggregateType: "order", aggregateId: order.id, dedupeKey: `order.payment_reminder:${order.id}`, notBefore: new Date(now.getTime() + 6 * 60 * 60 * 1000) }),
        ]);
        return { orderId: order.id, orderNumber: order.orderNumber, payPath: payPath(order), inquiryRef: quotation.inquiryRef, quoteNumber: quotation.quoteNumber };
      });
    } catch (error) {
      if (isUniqueViolation(error, "orderNumber")) continue;
      if (isUniqueViolation(error, "idempotencyKey")) {
        const winner = await prisma.order.findUnique({ where: { idempotencyKey }, select: { id: true, orderNumber: true } });
        if (winner) return { orderId: winner.id, orderNumber: winner.orderNumber, payPath: payPath(winner) };
      }
      throw error;
    }
  }
  if (!result) throw new AppError("server_error", "We could not create your order. Please try again.");
  await touchInquiry(result.inquiryRef, { status: "converted", orderId: result.orderId, systemMessage: `Quotation ${result.quoteNumber} was accepted. Order ${result.orderNumber} created.` });
  return { orderId: result.orderId, orderNumber: result.orderNumber, payPath: result.payPath };
}

export async function declineQuotation(token: string, reason: string): Promise<void> {
  const parsed = parseLinkToken(token);
  if (!parsed) throw errors.notFound("That quotation");
  const trimmed = reason.trim().slice(0, 600);
  const row = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "quotations" WHERE "id" = ${parsed.id}::uuid FOR UPDATE`;
    const quotation = await tx.quotation.findUnique({ where: { id: parsed.id } });
    if (!quotation) throw errors.notFound("That quotation");
    if (quotation.version !== parsed.version) throw new AppError("quotation_outdated", "This quotation has been updated. Please use the link in our latest email.");
    if (quotation.status === "DECLINED") return quotation;
    if (quotation.status !== "SENT") throw new AppError("quotation_closed", "This quotation is no longer open.");
    const updated = await tx.quotation.update({ where: { id: quotation.id }, data: { status: "DECLINED", respondedAt: new Date(), declineReason: trimmed || null } });
    await enqueue(tx, [
      staffEmailEvent(
        "staff-quotation-response",
        { quoteNumber: quotation.quoteNumber, name: quotation.customerName, accepted: false, reason: trimmed, adminUrl: `${env.NEXT_PUBLIC_SITE_URL}/admin/custom-orders/${quotation.inquiryRef}` },
        { aggregateType: "quotation", aggregateId: quotation.id, dedupeKey: `staff.quotation_declined:${quotation.id}:${quotation.version}`, setting: "newInquiry" },
      ),
    ]);
    return updated;
  });
  await touchInquiry(row.inquiryRef, { status: "declined", systemMessage: `Quotation ${row.quoteNumber} was declined${trimmed ? `: ${trimmed}` : "."}` });
}

/** Closes sent quotations whose validity date has passed. Part of the daily job. */
export async function expireQuotations(now: Date = new Date()): Promise<number> {
  const result = await prisma.quotation.updateMany({ where: { status: "SENT", validUntil: { lt: now } }, data: { status: "EXPIRED" } });
  return result.count;
}
