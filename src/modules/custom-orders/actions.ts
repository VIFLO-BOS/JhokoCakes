"use server";

import { z } from "zod";
import { errors } from "@/lib/result";
import { action } from "@/server/action";
import { audit } from "@/server/audit";
import { drainAfterResponse } from "@/server/outbox/dispatch";
import { RATE_LIMITS } from "@/server/rate-limit";
import type { Actor } from "@/modules/orders";
import {
  INQUIRY_STATUSES,
  INQUIRY_STATUS_LABELS,
  addInquiryMessage,
  assignInquiry,
  createInquiry,
  getInquiryForCustomer,
  quotationInputSchema,
  setInquiryInternalNote,
  setInquiryStatus,
} from "@/modules/custom-orders";
import {
  acceptQuotation,
  declineQuotation,
  saveQuotation as saveQuotationRecord,
  sendQuotation as sendQuotationRecord,
  withdrawQuotation as withdrawQuotationRecord,
} from "@/modules/custom-orders/quotations";

/**
 * Custom Order Studio actions (ARCHITECTURE §11). Customers act through their account or a
 * private link; staff need `inquiry:manage` for the conversation and `quotation:manage` to price.
 */

const inquiryId = z.string().regex(/^[a-f0-9]{24}$/i, "That request could not be found.");
const quotationId = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "That quotation could not be found.");
const linkToken = z.string().min(20).max(200);
const messageBody = z.string().trim().min(1, "Write a message first.").max(3000, "Keep your message under 3,000 characters.");

function staffActor(user: { id: string; name: string }): Actor {
  return { type: "STAFF", id: user.id, name: user.name };
}

/** The quotation a private link token belongs to: "<id>.<version>.<signature>". */
function quotationIdOf(token: string): string | undefined {
  return token.split(".")[0];
}

// ─────────────────────────────── Customers ───────────────────────────────

/**
 * Sends a request from the Custom Order Studio form. The input is checked in `createInquiry`
 * (which also answers bots that fill the hidden field as if they had succeeded).
 */
export const submitInquiry = action(
  { name: "inquiry.submit", access: "public", input: z.record(z.string(), z.unknown()), rateLimit: RATE_LIMITS.inquiry },
  async ({ input, user }) => {
    const created = await createInquiry(input, user ? { id: user.id } : null);
    drainAfterResponse(created.id);
    return { reference: created.reference, path: created.path, accountPath: user ? `/account/custom-orders/${created.id}` : null };
  },
);

/** A customer's reply on their request page. Access is checked again here: the account that made it, or the private link. */
export const sendCustomerMessage = action(
  { name: "inquiry.customer_message", access: "public", input: z.object({ id: inquiryId, token: z.string().max(100).nullable().optional(), body: messageBody }), rateLimit: RATE_LIMITS.quoteResponse },
  async ({ input, user }) => {
    const inquiry = await getInquiryForCustomer(input.id, { userId: user?.id ?? null, token: input.token });
    if (!inquiry) throw errors.notFound("That request");
    const result = await addInquiryMessage(inquiry.id, { from: "customer", authorName: inquiry.contact.name, body: input.body });
    drainAfterResponse(inquiry.id);
    return result;
  },
);

/** Accepts a quotation and creates the order. Returns where to pay the deposit. */
export const acceptQuote = action({ name: "quotation.accept", access: "public", input: z.object({ token: linkToken }), rateLimit: RATE_LIMITS.quoteResponse }, async ({ input }) => {
  const accepted = await acceptQuotation(input.token);
  drainAfterResponse(quotationIdOf(input.token));
  drainAfterResponse(accepted.orderId);
  return accepted;
});

export const declineQuote = action(
  { name: "quotation.decline", access: "public", input: z.object({ token: linkToken, reason: z.string().trim().max(600, "Keep the reason under 600 characters.").default("") }), rateLimit: RATE_LIMITS.quoteResponse },
  async ({ input }) => {
    await declineQuotation(input.token, input.reason);
    drainAfterResponse(quotationIdOf(input.token));
  },
);

// ─────────────────────────────── Staff: the request ───────────────────────────────

export const sendStaffMessage = action(
  { name: "inquiry.staff_message", access: "inquiry:manage", input: z.object({ id: inquiryId, body: messageBody }), rateLimit: RATE_LIMITS.staffWrite },
  async ({ input, user, ip }) => {
    const result = await addInquiryMessage(input.id, { from: "staff", authorName: user.name, body: input.body });
    await audit({ actor: user, action: "inquiry.message", entityType: "inquiry", entityId: input.id, summary: "Sent a message to the customer", changes: { status: result.status }, ip });
    drainAfterResponse(input.id);
    return result;
  },
);

export const changeInquiryStatus = action(
  { name: "inquiry.set_status", access: "inquiry:manage", input: z.object({ id: inquiryId, status: z.enum(INQUIRY_STATUSES) }), rateLimit: RATE_LIMITS.staffWrite },
  async ({ input, user, ip }) => {
    const moved = await setInquiryStatus(input.id, input.status);
    await audit({
      actor: user,
      action: "inquiry.set_status",
      entityType: "inquiry",
      entityId: input.id,
      summary: `Moved the request from "${INQUIRY_STATUS_LABELS[moved.from]}" to "${INQUIRY_STATUS_LABELS[moved.to]}"`,
      changes: moved,
      ip,
    });
    drainAfterResponse(input.id);
    return moved;
  },
);

export const setInquiryAssignee = action(
  { name: "inquiry.assign", access: "inquiry:manage", input: z.object({ id: inquiryId, assignee: z.enum(["me", "nobody"]) }), rateLimit: RATE_LIMITS.staffWrite },
  async ({ input, user, ip }) => {
    const staff = input.assignee === "me" ? { id: user.id, name: user.name } : null;
    await assignInquiry(input.id, staff);
    await audit({ actor: user, action: "inquiry.assign", entityType: "inquiry", entityId: input.id, summary: staff ? `Assigned the request to ${staff.name}` : "Unassigned the request", changes: { assignedToId: staff?.id ?? null }, ip });
    drainAfterResponse(input.id);
  },
);

export const saveInternalNote = action(
  { name: "inquiry.internal_note", access: "inquiry:manage", input: z.object({ id: inquiryId, note: z.string().max(4000, "Keep the note under 4,000 characters.") }), rateLimit: RATE_LIMITS.staffWrite },
  async ({ input, user, ip }) => {
    await setInquiryInternalNote(input.id, input.note);
    await audit({ actor: user, action: "inquiry.internal_note", entityType: "inquiry", entityId: input.id, summary: "Updated the internal note", ip });
    drainAfterResponse(input.id);
  },
);

// ─────────────────────────────── Staff: quotations ───────────────────────────────

/** Creates or updates the quotation for a request. Editing a sent quotation turns it back into a draft. */
export const saveQuotation = action(
  { name: "quotation.save", access: "quotation:manage", input: quotationInputSchema.extend({ inquiryId }), rateLimit: RATE_LIMITS.staffWrite },
  async ({ input, user, ip }) => {
    const { inquiryId: id, ...quotation } = input;
    const saved = await saveQuotationRecord(id, quotation, staffActor(user));
    await audit({
      actor: user,
      action: "quotation.save",
      entityType: "quotation",
      entityId: saved.id,
      summary: `Saved quotation ${saved.quoteNumber} as a draft`,
      changes: { inquiryId: id, total: saved.total, depositAmount: saved.depositAmount, lines: saved.items.length },
      ip,
    });
    drainAfterResponse(saved.id);
    return saved;
  },
);

export const sendQuotation = action(
  { name: "quotation.send", access: "quotation:manage", input: z.object({ quotationId, note: z.string().trim().max(300, "Keep the note under 300 characters.").default("") }), rateLimit: RATE_LIMITS.staffWrite },
  async ({ input, user, ip }) => {
    const sent = await sendQuotationRecord(input.quotationId, staffActor(user), input.note);
    await audit({
      actor: user,
      action: "quotation.send",
      entityType: "quotation",
      entityId: sent.id,
      summary: sent.version > 1 ? `Sent quotation ${sent.quoteNumber} version ${sent.version}` : `Sent quotation ${sent.quoteNumber}`,
      changes: { version: sent.version, total: sent.total, depositAmount: sent.depositAmount, note: input.note || undefined },
      ip,
    });
    drainAfterResponse(sent.id);
    drainAfterResponse(sent.inquiryId);
    return sent;
  },
);

export const withdrawQuotation = action(
  { name: "quotation.withdraw", access: "quotation:manage", input: z.object({ quotationId }), rateLimit: RATE_LIMITS.staffWrite },
  async ({ input, user, ip }) => {
    const withdrawn = await withdrawQuotationRecord(input.quotationId);
    await audit({ actor: user, action: "quotation.withdraw", entityType: "quotation", entityId: withdrawn.id, summary: `Withdrew quotation ${withdrawn.quoteNumber}`, ip });
    drainAfterResponse(withdrawn.id);
    return withdrawn;
  },
);
