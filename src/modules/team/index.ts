import "server-only";
import { randomBytes } from "node:crypto";
import { AppError, errors } from "@/lib/result";
import { audit } from "@/server/audit";
import { auth } from "@/server/auth/auth";
import { ROLE_LABELS, STAFF_ROLES, isStaffRole, toRole, type Role } from "@/server/auth/permissions";
import { provisionAccount, unguessablePassword } from "@/server/auth/provision";
import type { SessionUser } from "@/server/auth/session";
import { advisoryLock, prisma, type Tx } from "@/server/db/prisma";
import { sendTemplate } from "@/server/email/send";
import { logger } from "@/server/logger";
import { teamChangeProblem, type TeamMember, type TeamRole } from "@/modules/team/types";

/**
 * The team screen (ARCHITECTURE §12.2, §12.4): staff accounts, invitations, roles and access.
 * Callers are admins (permission "team:manage"); the Server Actions in `./actions.ts` check that
 * and the actor's password before anything here runs. Every change is audit-logged.
 */

type Actor = Pick<SessionUser, "id" | "email" | "role" | "name">;

/** Serialises role changes so two admins cannot demote each other at the same moment. */
const TEAM_LOCK = "team.roles";

/** How long an invitation (set-your-password) link works. Matches the email's wording and Better Auth's reset links. */
const PASSWORD_LINK_SECONDS = 60 * 60;

// ─────────────────────────────── Reads ───────────────────────────────

/** Every account with a staff role, admins first, then by name. */
export async function listTeam(): Promise<TeamMember[]> {
  const users = await prisma.user.findMany({
    where: { role: { in: [...STAFF_ROLES] } },
    select: { id: true, name: true, email: true, role: true, emailVerified: true, twoFactorEnabled: true, banned: true, createdAt: true },
  });
  if (users.length === 0) return [];

  const now = new Date();
  const sessions = await prisma.session.groupBy({
    by: ["userId"],
    where: { userId: { in: users.map((user) => user.id) }, expiresAt: { gt: now } },
    _max: { updatedAt: true },
    _count: { _all: true },
  });
  const byUser = new Map(sessions.map((row) => [row.userId, row]));

  const order: Record<TeamRole, number> = { admin: 0, manager: 1, staff: 2 };
  return users
    .map((user) => {
      const activity = byUser.get(user.id);
      return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: toRole(user.role) as TeamRole,
        emailVerified: user.emailVerified,
        twoFactorEnabled: Boolean(user.twoFactorEnabled),
        banned: Boolean(user.banned),
        createdAt: user.createdAt,
        lastActiveAt: activity?._max.updatedAt ?? null,
        activeSessions: activity?._count._all ?? 0,
      };
    })
    .sort((a, b) => order[a.role] - order[b.role] || a.name.localeCompare(b.name));
}

/** Admins who can still sign in. */
async function countAdmins(client: Tx = prisma): Promise<number> {
  return client.user.count({ where: { role: "admin", OR: [{ banned: false }, { banned: null }] } });
}

export async function getTeamSummary(): Promise<{ adminCount: number }> {
  return { adminCount: await countAdmins() };
}

async function findStaffMember(client: Tx, userId: string) {
  const user = await client.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, role: true } });
  if (!user || !isStaffRole(toRole(user.role))) throw errors.notFound("That team member");
  return { ...user, role: toRole(user.role) };
}

// ─────────────────────────────── Password links ───────────────────────────────

/**
 * A single-use "choose your password" link, built the way Better Auth builds its reset links so its
 * own `/reset-password/:token` endpoint accepts it. The token is stored only in Better Auth's
 * verification table, never in the outbox or a log.
 */
async function createPasswordLink(userId: string, callbackPath: string): Promise<string> {
  const context = await auth.$context;
  const token = randomBytes(24).toString("hex");
  const created = await context.internalAdapter.createVerificationValue({
    value: userId,
    identifier: `reset-password:${token}`,
    expiresAt: new Date(Date.now() + PASSWORD_LINK_SECONDS * 1000),
  });
  if (!created) throw new AppError("link_failed", "We could not create a sign-in link right now. Please try again.");
  return `${context.baseURL}/reset-password/${token}?callbackURL=${encodeURIComponent(callbackPath)}`;
}

/** Emails the invitation with a fresh link. Sent at once (not through the outbox) so the link is never stored in plain text. */
async function sendInvitation(member: { id: string; name: string; email: string; role: Role }, invitedBy: string): Promise<boolean> {
  try {
    const url = await createPasswordLink(member.id, "/reset-password?invite=1");
    const result = await sendTemplate("staff-invite", member.email, { name: member.name, url, roleLabel: ROLE_LABELS[member.role], invitedBy }, { relatedType: "user", relatedId: member.id });
    if (!result.ok) logger.warn("team.invite_email_failed", { userId: member.id, error: result.error });
    return result.ok;
  } catch (error) {
    logger.error("team.invite_email_failed", { userId: member.id, error });
    return false;
  }
}

// ─────────────────────────────── Commands ───────────────────────────────

export type InviteResult = { userId: string; email: string; created: boolean; emailSent: boolean };

/**
 * Adds someone to the team. A new address gets a new account with a password nobody knows, and the
 * invitation email lets them choose their own. An existing customer account is given the role only
 * when its email address is confirmed: otherwise anyone could register an address before the
 * owner invites it and receive staff access.
 */
export async function inviteStaff(actor: Actor, input: { name: string; email: string; role: TeamRole }, ip?: string): Promise<InviteResult> {
  const email = input.email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true, name: true, role: true, emailVerified: true, banned: true } });

  if (existing) {
    const currentRole = toRole(existing.role);
    if (isStaffRole(currentRole)) throw errors.conflict(`${email} is already on the team as ${ROLE_LABELS[currentRole].toLowerCase()}.`);
    if (existing.banned) throw errors.conflict("That account is blocked. It cannot be given dashboard access.");
    if (!existing.emailVerified) {
      throw new AppError(
        "unverified_account",
        "That email address belongs to a customer account that has not been confirmed. Ask them to confirm their email address from their account, then invite them again.",
        { fieldErrors: { email: ["This customer account has not confirmed its email address yet."] } },
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: existing.id }, data: { role: input.role } });
      // Signed in as a customer until now: start again so the dashboard's checks apply from the first request.
      await tx.session.deleteMany({ where: { userId: existing.id } });
      await audit(
        {
          actor,
          action: "team.grant_access",
          entityType: "user",
          entityId: existing.id,
          summary: `Gave ${email} dashboard access as ${ROLE_LABELS[input.role]}`,
          changes: { role: { from: currentRole, to: input.role } },
          ip,
        },
        tx,
      );
    });
    const emailSent = await sendInvitation({ id: existing.id, name: existing.name, email, role: input.role }, actor.name);
    return { userId: existing.id, email, created: false, emailSent };
  }

  const created = await provisionAccount({ name: input.name, email, password: unguessablePassword(), role: input.role, emailVerified: false });
  await audit({
    actor,
    action: "team.invite",
    entityType: "user",
    entityId: created.id,
    summary: `Invited ${email} as ${ROLE_LABELS[input.role]}`,
    changes: { name: input.name.trim(), role: input.role },
    ip,
  });
  const emailSent = await sendInvitation({ id: created.id, name: input.name.trim(), email, role: input.role }, actor.name);
  return { userId: created.id, email, created: true, emailSent };
}

/** Emails a team member a fresh "choose your password" link, e.g. when the first one expired. */
export async function resendInvitation(actor: Actor, userId: string, ip?: string): Promise<{ emailSent: boolean; email: string }> {
  const member = await findStaffMember(prisma, userId);
  const emailSent = await sendInvitation(member, actor.name);
  await audit({ actor, action: "team.send_password_link", entityType: "user", entityId: member.id, summary: `Sent a set-password link to ${member.email}`, ip });
  return { emailSent, email: member.email };
}

export async function changeStaffRole(actor: Actor, userId: string, role: TeamRole, ip?: string): Promise<{ changed: boolean; role: TeamRole }> {
  return prisma.$transaction(async (tx) => {
    await advisoryLock(tx, TEAM_LOCK);
    const member = await findStaffMember(tx, userId);
    if (member.role === role) return { changed: false, role };
    const problem = teamChangeProblem({ actorId: actor.id, target: member, nextRole: role, adminCount: await countAdmins(tx) });
    if (problem) throw new AppError("forbidden_change", problem);

    await tx.user.update({ where: { id: member.id }, data: { role } });
    await audit(
      {
        actor,
        action: "team.set_role",
        entityType: "user",
        entityId: member.id,
        summary: `Changed ${member.email} from ${ROLE_LABELS[member.role]} to ${ROLE_LABELS[role]}`,
        changes: { role: { from: member.role, to: role } },
        ip,
      },
      tx,
    );
    return { changed: true, role };
  });
}

/** Ends every session of a team member: they must sign in again (with their second step) on every device. */
export async function revokeStaffSessions(actor: Actor, userId: string, ip?: string): Promise<{ revoked: number }> {
  return prisma.$transaction(async (tx) => {
    const member = await findStaffMember(tx, userId);
    if (member.id === actor.id) throw new AppError("forbidden_change", "To sign yourself out, use Sign out. This control is for other team members.");
    const { count } = await tx.session.deleteMany({ where: { userId: member.id } });
    await audit(
      { actor, action: "team.revoke_sessions", entityType: "user", entityId: member.id, summary: `Signed ${member.email} out of ${count} ${count === 1 ? "session" : "sessions"}`, changes: { sessions: count }, ip },
      tx,
    );
    return { revoked: count };
  });
}

/**
 * Takes away dashboard access: the account becomes a customer account and every session ends.
 * Their orders and customer data are untouched, and they can be invited again later.
 */
export async function removeStaffAccess(actor: Actor, userId: string, ip?: string): Promise<{ email: string }> {
  return prisma.$transaction(async (tx) => {
    await advisoryLock(tx, TEAM_LOCK);
    const member = await findStaffMember(tx, userId);
    const problem = teamChangeProblem({ actorId: actor.id, target: member, nextRole: "customer", adminCount: await countAdmins(tx) });
    if (problem) throw new AppError("forbidden_change", problem);

    await tx.user.update({ where: { id: member.id }, data: { role: "customer" } });
    const { count } = await tx.session.deleteMany({ where: { userId: member.id } });
    await audit(
      {
        actor,
        action: "team.remove_access",
        entityType: "user",
        entityId: member.id,
        summary: `Removed dashboard access for ${member.email} (was ${ROLE_LABELS[member.role]})`,
        changes: { role: { from: member.role, to: "customer" }, sessionsEnded: count },
        ip,
      },
      tx,
    );
    return { email: member.email };
  });
}
