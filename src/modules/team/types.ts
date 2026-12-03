import { z } from "zod";
import type { Role } from "@/server/auth/permissions";

/**
 * Input shapes and rules for the team screen. No server imports: the browser forms and the
 * Server Actions in `./actions.ts` validate with the same schemas, and the screen uses the same
 * guard to explain why a control is unavailable.
 */

/** Roles an admin can give from the team screen. "customer" is reached only by removing access. */
export const TEAM_ROLES = ["staff", "manager", "admin"] as const satisfies readonly Role[];
export type TeamRole = (typeof TEAM_ROLES)[number];

export const TEAM_ROLE_SUMMARY: Record<TeamRole, string> = {
  staff: "Sees orders and custom requests, and moves orders through production and delivery.",
  manager: "Everything staff can do, plus the catalogue, customers, payments, refunds, promotions and content.",
  admin: "Full access, including settings, delivery set-up and this team screen.",
};

const userId = z.string().trim().min(1).max(64);
const password = z.string().min(1, "Enter your password.").max(128, "That password is too long.");

export const inviteStaffSchema = z.object({
  name: z.string().trim().min(2, "Enter their name.").max(80, "Keep the name under 80 characters."),
  email: z.string().trim().toLowerCase().max(254, "That email address is too long.").pipe(z.email("Enter a valid email address.")),
  role: z.enum(TEAM_ROLES, "Choose a role."),
});
export type InviteStaffInput = z.input<typeof inviteStaffSchema>;

export const changeRoleSchema = z.object({
  userId,
  role: z.enum(TEAM_ROLES, "Choose a role."),
  /** Role changes need the admin's own password again (ARCHITECTURE §19.1 #5). */
  password,
});
export type ChangeRoleInput = z.input<typeof changeRoleSchema>;

export const removeAccessSchema = z.object({ userId, password });
export type RemoveAccessInput = z.input<typeof removeAccessSchema>;

export const memberSchema = z.object({ userId });
export type MemberInput = z.input<typeof memberSchema>;

/** One row of the team screen. */
export type TeamMember = {
  id: string;
  name: string;
  email: string;
  role: TeamRole;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  banned: boolean;
  createdAt: Date;
  /** Latest activity on any of their sessions, or null when they have none. */
  lastActiveAt: Date | null;
  /** Sessions that have not expired. */
  activeSessions: number;
};

/**
 * Why a change to `target` is not allowed, or null when it is. `nextRole` is "customer" when the
 * change removes dashboard access. `adminCount` is the number of admins who can still sign in.
 */
export function teamChangeProblem(change: { actorId: string; target: { id: string; role: Role }; nextRole: Role; adminCount: number }): string | null {
  if (change.actorId === change.target.id) return "You cannot change your own role or remove your own access. Ask another admin to do it.";
  if (change.target.role === "admin" && change.nextRole !== "admin" && change.adminCount <= 1) {
    return "This is the only admin. Make someone else an admin first, so the shop always has an owner who can manage the team.";
  }
  return null;
}
