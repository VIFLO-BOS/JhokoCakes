import { formatDateKey, formatMinutes, parseTimeOfDay } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { Inquiry, InquiryStatus } from "@/modules/custom-orders/types";

/** Wording shared by the customer and staff views of a custom order request. Safe in the browser. */

export const PREFERRED_CONTACT_LABELS: Record<Inquiry["contact"]["preferredContact"], string> = {
  whatsapp: "WhatsApp",
  phone: "Phone call",
  email: "Email",
};

export const FULFILMENT_LABELS: Record<Inquiry["fulfilmentMethod"], string> = {
  PICKUP: "Pickup from the bakery",
  DELIVERY: "Delivery",
};

/** What each status means for the customer, and what happens next. */
export const CUSTOMER_STATUS_COPY: Record<InquiryStatus, string> = {
  new: "We have your request. One of our cake artists will look at it and reply here.",
  in_review: "Our cake artists are working through your brief. We will reply here with questions or a quotation.",
  awaiting_customer: "We have asked you something. Reply below so we can carry on with your cake.",
  quoted: "Your quotation is ready. Look it over and accept it to confirm your order.",
  accepted: "You accepted the quotation. Pay the deposit to confirm your order.",
  converted: "You accepted the quotation and your order has been created.",
  declined: "This request is not going ahead. Send us a message if you would like to pick it up again.",
  closed: "This request is closed. Send us a message if you would like to reopen it.",
};

/** "₦50,000 – ₦80,000", "Up to ₦80,000", "From ₦50,000", or null when no budget was given. */
export function formatBudget(min: number | null, max: number | null): string | null {
  if (min !== null && max !== null) return min === max ? formatMoney(min) : `${formatMoney(min)} – ${formatMoney(max)}`;
  if (max !== null) return `Up to ${formatMoney(max)}`;
  if (min !== null) return `From ${formatMoney(min)}`;
  return null;
}

/** "Saturday, 19 December 2026 at 2:00 PM" (or without the time when none was given). */
export function formatEventDate(dateKey: string, time: string, style: "long" | "medium" | "short" = "long"): string {
  const minutes = time ? parseTimeOfDay(time) : null;
  const date = formatDateKey(dateKey, style);
  return minutes === null ? date : `${date} at ${formatMinutes(minutes)}`;
}

/** "3 tiers, serves about 120", "Serves about 40" and so on; null when the customer left all of it open. */
export function describeSize(servings: number | null, tiers: number | null): string | null {
  const parts: string[] = [];
  if (tiers) parts.push(`${tiers} tier${tiers === 1 ? "" : "s"}`);
  if (servings) parts.push(`serves about ${servings.toLocaleString("en-NG")}`);
  if (parts.length === 0) return null;
  const text = parts.join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}
