import "server-only";
import { prisma } from "@/server/db/prisma";
import { can, type Role } from "@/server/auth/permissions";
import { countNewContactMessages } from "@/modules/content";

/** The counts beside the dashboard navigation links, keyed by the link they belong to. */
export type AdminNavBadges = { "/admin/orders": number; "/admin/messages": number; "/admin/payments": number };

/**
 * Work waiting for staff: confirmed orders not yet in production, new contact messages, and payments
 * that need a decision (held for review, or with a refund due). A count the role may not see is 0.
 */
export async function getAdminNavBadges(user: { role: Role }): Promise<AdminNavBadges> {
  const [confirmedOrders, newMessages, paymentsToReview] = await Promise.all([
    can(user, "order:read") ? prisma.order.count({ where: { status: "CONFIRMED" } }) : 0,
    can(user, "message:read") ? countNewContactMessages().catch(() => 0) : 0,
    can(user, "payment:read") ? prisma.payment.count({ where: { OR: [{ status: "NEEDS_REVIEW" }, { refundDue: { gt: 0 } }] } }) : 0,
  ]);
  return { "/admin/orders": confirmedOrders, "/admin/messages": newMessages, "/admin/payments": paymentsToReview };
}
