import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

/**
 * A cheap first pass only (ARCHITECTURE §12.5): visitors with no session cookie are sent to
 * sign in before reaching the account or admin areas. This is a convenience, not a security
 * boundary. Layouts, pages and every Server Action perform the real checks against the database.
 *
 * It also passes the request path to server components (as `x-pathname`), which the admin
 * layout uses to keep the two-step verification page reachable during enrolment.
 */
export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hasSession = Boolean(getSessionCookie(request, { cookiePrefix: "jhoko" }));

  if (!hasSession) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(`${pathname}${search}`)}`;
    return NextResponse.redirect(url);
  }

  const headers = new Headers(request.headers);
  headers.set("x-pathname", pathname);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/account/:path*", "/admin/:path*"],
};
