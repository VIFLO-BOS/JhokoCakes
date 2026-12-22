import { Clock } from "lucide-react";
import { Badge, type BadgeSize, type BadgeTone } from "@/components/ui/badge";
import { humanise } from "@/lib/utils";

export type StatusKind = "order" | "orderPayment" | "payment" | "refund" | "delivery" | "quotation" | "inquiry" | "review" | "product" | "coupon";

type StatusStyle = { label: string; tone: BadgeTone };

/**
 * Wording is written for customers and reads the same to staff.
 * Tones: warning = waiting on someone, info / champagne / blush = under way, success = done, danger = failed, neutral = closed.
 */
const STATUSES: Record<StatusKind, Record<string, StatusStyle>> = {
  order: {
    PENDING_PAYMENT: { label: "Awaiting payment", tone: "warning" },
    CONFIRMED: { label: "Confirmed", tone: "info" },
    IN_PRODUCTION: { label: "Being prepared", tone: "champagne" },
    READY_FOR_PICKUP: { label: "Ready for pickup", tone: "blush" },
    OUT_FOR_DELIVERY: { label: "Out for delivery", tone: "blush" },
    COMPLETED: { label: "Completed", tone: "success" },
    CANCELLED: { label: "Cancelled", tone: "danger" },
    EXPIRED: { label: "Expired", tone: "neutral" },
  },
  orderPayment: {
    UNPAID: { label: "Unpaid", tone: "warning" },
    PARTIALLY_PAID: { label: "Part paid", tone: "info" },
    PAID: { label: "Paid", tone: "success" },
    PARTIALLY_REFUNDED: { label: "Part refunded", tone: "neutral" },
    REFUNDED: { label: "Refunded", tone: "neutral" },
  },
  payment: {
    INITIATED: { label: "Started", tone: "neutral" },
    PENDING: { label: "Processing", tone: "warning" },
    SUCCEEDED: { label: "Successful", tone: "success" },
    FAILED: { label: "Failed", tone: "danger" },
    ABANDONED: { label: "Not completed", tone: "neutral" },
    EXPIRED: { label: "Expired", tone: "neutral" },
    NEEDS_REVIEW: { label: "Under review", tone: "warning" },
    NOT_REQUIRED: { label: "Not required", tone: "neutral" },
  },
  refund: {
    REQUESTED: { label: "Requested", tone: "warning" },
    PENDING: { label: "Processing", tone: "info" },
    PROCESSED: { label: "Refunded", tone: "success" },
    FAILED: { label: "Failed", tone: "danger" },
  },
  delivery: {
    PENDING: { label: "Awaiting dispatch", tone: "neutral" },
    SCHEDULED: { label: "Scheduled", tone: "info" },
    DISPATCHED: { label: "On the way", tone: "blush" },
    COMPLETED: { label: "Delivered", tone: "success" },
    FAILED: { label: "Delivery failed", tone: "danger" },
  },
  quotation: {
    DRAFT: { label: "Draft", tone: "neutral" },
    SENT: { label: "Sent", tone: "info" },
    ACCEPTED: { label: "Accepted", tone: "success" },
    DECLINED: { label: "Declined", tone: "danger" },
    EXPIRED: { label: "Expired", tone: "neutral" },
    WITHDRAWN: { label: "Withdrawn", tone: "neutral" },
    CONVERTED: { label: "Ordered", tone: "dark" },
  },
  inquiry: {
    new: { label: "New", tone: "champagne" },
    in_review: { label: "In review", tone: "info" },
    awaiting_customer: { label: "Awaiting reply", tone: "warning" },
    quoted: { label: "Quote sent", tone: "blush" },
    accepted: { label: "Accepted", tone: "success" },
    converted: { label: "Ordered", tone: "dark" },
    declined: { label: "Declined", tone: "danger" },
    closed: { label: "Closed", tone: "neutral" },
  },
  review: {
    pending: { label: "Awaiting approval", tone: "warning" },
    approved: { label: "Published", tone: "success" },
    rejected: { label: "Not published", tone: "danger" },
  },
  product: {
    draft: { label: "Draft", tone: "neutral" },
    published: { label: "Published", tone: "success" },
    archived: { label: "Archived", tone: "dark" },
  },
  coupon: {
    active: { label: "Active", tone: "success" },
    scheduled: { label: "Scheduled", tone: "info" },
    expired: { label: "Expired", tone: "neutral" },
    inactive: { label: "Inactive", tone: "neutral" },
    exhausted: { label: "Fully used", tone: "warning" },
  },
};

function styleOf(kind: StatusKind, status: string): StatusStyle {
  return STATUSES[kind][status] ?? { label: humanise(status), tone: "neutral" };
}

/** The wording shown for a status, for use outside a badge (emails, timelines, filter options). */
export function statusLabel(kind: StatusKind, status: string): string {
  return styleOf(kind, status).label;
}

export interface StatusBadgeProps {
  kind: StatusKind;
  status: string;
  size?: BadgeSize;
  className?: string;
}

export function StatusBadge({ kind, status, size, className }: StatusBadgeProps) {
  const { label, tone } = styleOf(kind, status);
  return (
    <Badge tone={tone} size={size} className={className}>
      {/* Noir only: amber sits close to the brand's gold there, so a "waiting" status also carries a clock. Admin does not show it. */}
      {tone === "warning" ? <Clock aria-hidden="true" className="hidden [html:has([data-theme=noir])_&]:block" /> : null}
      {label}
    </Badge>
  );
}
