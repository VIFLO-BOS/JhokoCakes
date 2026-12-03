"use server";

import { AppError } from "@/lib/result";
import { action } from "@/server/action";
import { isStaffRole } from "@/server/auth/permissions";
import { safeNextPath } from "@/server/auth/session";
import { logger } from "@/server/logger";
import { RATE_LIMITS } from "@/server/rate-limit";
import { deleteCustomerData } from "@/modules/customers";
import { linkGuestOrdersToUser } from "@/modules/orders";
import { countOpenOrders, deleteUserRow, getEmailState } from "@/modules/account/queries";
import { deleteAccountSchema, signInDestinationSchema } from "@/modules/account/types";

/**
 * Account actions that are not about profile data (those live in `@/modules/customers/actions`).
 * The account id always comes from the session.
 */

/** Where to go once signed in: staff to the dashboard, customers to where they were heading. */
export const signInDestination = action({ name: "account.destination", access: "user", input: signInDestinationSchema }, async ({ input, user }) => {
  if (isStaffRole(user.role)) {
    const next = safeNextPath(input.next, "/admin");
    return { path: next === "/admin" || next.startsWith("/admin/") || next.startsWith("/admin?") ? next : "/admin" };
  }
  const next = safeNextPath(input.next, "/account");
  return { path: next.startsWith("/admin") || next.startsWith("/login") || next.startsWith("/register") ? "/account" : next };
});

/**
 * Attaches earlier guest orders placed with this email (ARCHITECTURE §12.3). Only once the
 * address is verified, read from the database rather than the session cookie's short cache.
 */
export const claimGuestOrders = action({ name: "account.claimGuestOrders", access: "user", rateLimit: RATE_LIMITS.cartWrite }, async ({ user }) => {
  const state = await getEmailState(user.id);
  if (!state?.emailVerified) return { verified: false, attached: 0 };
  const attached = await linkGuestOrdersToUser(user.id, state.email);
  if (attached > 0) logger.info("account.guest_orders_linked", { userId: user.id, count: attached });
  return { verified: true, attached };
});

/**
 * Deletes the signed-in customer's account (ARCHITECTURE §8.7). Refused while an order is still
 * owed or on its way. MongoDB data goes first; then the account row, which detaches orders
 * (their snapshots stay as financial records) and removes sessions with it.
 */
export const deleteMyAccount = action({ name: "account.delete", access: "user", input: deleteAccountSchema, rateLimit: { limit: 5, windowSeconds: 600 } }, async ({ user }) => {
  if (isStaffRole(user.role)) throw new AppError("forbidden", "Staff accounts are managed by an administrator. Ask the owner to remove your account.");
  const open = await countOpenOrders(user.id);
  if (open > 0) {
    throw new AppError(
      "open_orders",
      open === 1
        ? "You have an order that is unpaid or still in progress. You can delete your account once it is completed or cancelled."
        : `You have ${open} orders that are unpaid or still in progress. You can delete your account once they are completed or cancelled.`,
    );
  }
  await deleteCustomerData(user.id);
  await deleteUserRow(user.id);
  logger.info("account.deleted", { userId: user.id });
  return { deleted: true };
});
