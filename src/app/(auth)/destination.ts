import "server-only";
import { redirect } from "next/navigation";
import { getCurrentUserFresh, homeForRole, type SessionUser } from "@/server/auth/session";
import { readParam, type SearchParams } from "@/modules/analytics/params";
import { signInDestination } from "@/modules/account/actions";

/**
 * Shared by the sign-in pages. The session is read fresh (not from the cookie cache), so a
 * revoked session can never bounce between the dashboard and the sign-in page.
 */

/** The `next` parameter, or null. The destination rules (safe paths only) are applied by `signInDestination`. */
export function readNext(params: SearchParams): string | null {
  const value = params.next;
  const first = Array.isArray(value) ? value[0] : value;
  return typeof first === "string" && first.length > 0 && first.length <= 500 ? first : null;
}

export { readParam };

/** Where a signed-in person should go: staff to the dashboard, customers to `next` or their account. */
export async function destinationFor(user: SessionUser, next: string | null): Promise<string> {
  const result = await signInDestination({ next });
  return result.ok ? result.data.path : homeForRole(user.role);
}

/** For pages that only make sense signed out (sign in, register, forgot password): sends signed-in visitors on. */
export async function redirectIfSignedIn(next: string | null): Promise<void> {
  const user = await getCurrentUserFresh();
  if (user) redirect(await destinationFor(user, next));
}
