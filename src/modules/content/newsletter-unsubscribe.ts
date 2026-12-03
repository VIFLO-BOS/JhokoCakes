import "server-only";
import { verifyDerivedToken } from "@/server/request";

/**
 * Reading an unsubscribe link (`unsubscribePath`) without acting on it, so the page can ask the
 * reader to confirm instead of unsubscribing on a plain visit (mail scanners open links too).
 */
export function isUnsubscribeLinkValid(email: string, token: string): boolean {
  const address = email.trim().toLowerCase();
  if (!address || address.length > 200) return false;
  return verifyDerivedToken("newsletter", address, token);
}
