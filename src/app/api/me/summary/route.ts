import { NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth/session";
import { isStaffRole } from "@/server/auth/permissions";
import { logger } from "@/server/logger";
import { getCartCount } from "@/modules/cart";
import { countUnreadNotifications } from "@/modules/customers";

/**
 * The visitor's own header state: cart count, name, unread notifications.
 * Public pages are served from cache, so the header fetches this after loading. It returns
 * only the caller's own data and is never cached.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export type MeSummary = {
  cartCount: number;
  user: { name: string; firstName: string; isStaff: boolean; emailVerified: boolean } | null;
  unreadNotifications: number;
};

export async function GET() {
  const summary: MeSummary = { cartCount: 0, user: null, unreadNotifications: 0 };
  try {
    const user = await getCurrentUser();
    const [cartCount, unread] = await Promise.all([getCartCount(), user ? countUnreadNotifications(user.id) : Promise.resolve(0)]);
    summary.cartCount = cartCount;
    summary.unreadNotifications = unread;
    if (user) summary.user = { name: user.name, firstName: user.name.trim().split(/\s+/)[0] ?? user.name, isStaff: isStaffRole(user.role), emailVerified: user.emailVerified };
  } catch (error) {
    // The header must never break a page: on failure it simply shows the signed-out, empty state.
    logger.warn("me.summary_failed", { error });
  }
  return NextResponse.json(summary, { headers: { "Cache-Control": "private, no-store" } });
}
