"use server";

import { action } from "@/server/action";
import { changeStaffRole, inviteStaff, removeStaffAccess, resendInvitation, revokeStaffSessions } from "@/modules/team";
import { requireOwnPassword } from "@/modules/team/password";
import { changeRoleSchema, inviteStaffSchema, memberSchema, removeAccessSchema } from "@/modules/team/types";

/**
 * Team actions (ARCHITECTURE §12.4, §19.1 #5): admins only. Role changes and removals need the
 * admin's own password again. Every change is audit-logged by the module.
 */

const TEAM_RATE = { limit: 30, windowSeconds: 600 };

export const inviteStaffAction = action({ name: "team.invite", access: "team:manage", input: inviteStaffSchema, rateLimit: TEAM_RATE }, async ({ input, user, ip }) =>
  inviteStaff(user, input, ip),
);

export const resendInvitationAction = action({ name: "team.sendPasswordLink", access: "team:manage", input: memberSchema, rateLimit: TEAM_RATE }, async ({ input, user, ip }) =>
  resendInvitation(user, input.userId, ip),
);

export const changeStaffRoleAction = action({ name: "team.setRole", access: "team:manage", input: changeRoleSchema, rateLimit: TEAM_RATE }, async ({ input, user, ip }) => {
  await requireOwnPassword(user.id, input.password);
  return changeStaffRole(user, input.userId, input.role, ip);
});

export const revokeStaffSessionsAction = action({ name: "team.revokeSessions", access: "team:manage", input: memberSchema, rateLimit: TEAM_RATE }, async ({ input, user, ip }) =>
  revokeStaffSessions(user, input.userId, ip),
);

export const removeStaffAccessAction = action({ name: "team.removeAccess", access: "team:manage", input: removeAccessSchema, rateLimit: TEAM_RATE }, async ({ input, user, ip }) => {
  await requireOwnPassword(user.id, input.password);
  return removeStaffAccess(user, input.userId, ip);
});
