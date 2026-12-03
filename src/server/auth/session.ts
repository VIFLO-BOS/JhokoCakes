import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/server/auth/auth";
import { env } from "@/server/env";
import { can, isStaffRole, toRole, type Permission, type Role } from "@/server/auth/permissions";

/**
 * Session helpers. Pages and layouts use the `require*` functions (they redirect);
 * Server Actions go through `server/action.ts`, which returns typed failures instead.
 */

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  role: Role;
  twoFactorEnabled: boolean;
  banned: boolean;
  createdAt: Date;
};

type RawUser = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image?: string | null;
  role?: string | null;
  twoFactorEnabled?: boolean | null;
  banned?: boolean | null;
  createdAt: Date;
};

function toSessionUser(user: RawUser): SessionUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    emailVerified: user.emailVerified,
    image: user.image ?? null,
    role: toRole(user.role),
    twoFactorEnabled: Boolean(user.twoFactorEnabled),
    banned: Boolean(user.banned),
    createdAt: user.createdAt,
  };
}

/** The signed-in user, or null. Cached for the duration of one request. May use the short cookie cache. */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return null;
  const user = toSessionUser(session.user as RawUser);
  return user.banned ? null : user;
});

/**
 * The signed-in user read straight from the database, ignoring the cookie cache.
 * Used for every staff check so that a role change, ban, or revoked session applies immediately.
 */
export const getCurrentUserFresh = cache(async (): Promise<SessionUser | null> => {
  const session = await auth.api.getSession({ headers: await headers(), query: { disableCookieCache: true } });
  if (!session?.user) return null;
  const user = toSessionUser(session.user as RawUser);
  return user.banned ? null : user;
});

function loginUrl(next?: string): string {
  return next ? `/login?next=${encodeURIComponent(next)}` : "/login";
}

/** For pages in the account area: redirects visitors who are not signed in. */
export async function requireUser(next?: string): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect(loginUrl(next));
  return user;
}

/** True when this staff member still has to enrol an authenticator app before using the dashboard. */
export function mustEnrolTwoFactor(user: SessionUser): boolean {
  return env.requireStaff2fa && isStaffRole(user.role) && !user.twoFactorEnabled;
}

/**
 * For pages in the admin area. Customers get a 404 (the dashboard's existence is not advertised);
 * signed-out visitors are sent to sign in.
 */
export async function requireStaff(permission: Permission = "dashboard:access", next = "/admin"): Promise<SessionUser> {
  const user = await getCurrentUserFresh();
  if (!user) redirect(loginUrl(next));
  if (!isStaffRole(user.role)) notFound();
  if (mustEnrolTwoFactor(user)) redirect("/admin/security");
  if (!can(user, permission)) redirect("/admin?denied=1");
  return user;
}

/** Same as requireStaff but without the two-factor redirect: used by the enrolment page itself. */
export async function requireStaffForEnrolment(): Promise<SessionUser> {
  const user = await getCurrentUserFresh();
  if (!user) redirect(loginUrl("/admin/security"));
  if (!isStaffRole(user.role)) notFound();
  return user;
}

/** Where to send someone after signing in. Only same-site paths are accepted. */
export function safeNextPath(next: string | null | undefined, fallback = "/account"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\") || next.includes("\n")) return fallback;
  return next;
}

export function homeForRole(role: Role): string {
  return isStaffRole(role) ? "/admin" : "/account";
}
