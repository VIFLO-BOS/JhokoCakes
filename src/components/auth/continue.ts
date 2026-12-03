"use client";

import { claimGuestOrders, signInDestination } from "@/modules/account/actions";

/**
 * After a successful sign-in (password, or the second step): works out where to go with the
 * server's rules, attaches a customer's earlier guest orders (only once their email is verified;
 * the action checks), and loads the destination fresh so every part of the page sees the session.
 */
export async function continueAfterSignIn(next: string | null): Promise<void> {
  let path = "/account";
  try {
    const result = await signInDestination({ next });
    if (result.ok) path = result.data.path;
  } catch {
    // Fall back to the account page; it sends staff on to the dashboard.
  }
  if (!path.startsWith("/admin")) {
    try {
      await claimGuestOrders();
    } catch {
      // Not worth holding up sign-in: the verify-email page and the next sign-in try again.
    }
  }
  window.location.assign(path);
}
