import { createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements } from "better-auth/plugins/admin/access";

/**
 * Roles and permissions (ARCHITECTURE §12.4).
 *
 * Feature code never compares role strings. It asks `can(user, "refund:create")`.
 * This file is the single place where a capability is granted to a role.
 * It has no server-only imports so the admin navigation can use `can` in the browser too;
 * the server still re-checks every action.
 */

export const ROLES = ["customer", "staff", "manager", "admin"] as const;
export type Role = (typeof ROLES)[number];

export const STAFF_ROLES: readonly Role[] = ["staff", "manager", "admin"];

export const ROLE_LABELS: Record<Role, string> = {
  customer: "Customer",
  staff: "Staff (kitchen and dispatch)",
  manager: "Manager",
  admin: "Admin (owner)",
};

const STAFF_UP: readonly Role[] = ["staff", "manager", "admin"];
const MANAGER_UP: readonly Role[] = ["manager", "admin"];
const ADMIN_ONLY: readonly Role[] = ["admin"];

export const PERMISSIONS = {
  "dashboard:access": STAFF_UP,

  "order:read": STAFF_UP,
  "order:update_status": STAFF_UP,
  /** Cancel, edit fulfilment details, add staff notes, override the balance guard. */
  "order:manage": MANAGER_UP,

  "inquiry:read": STAFF_UP,
  "inquiry:manage": MANAGER_UP,
  "quotation:manage": MANAGER_UP,

  "catalog:read": STAFF_UP,
  "catalog:write": MANAGER_UP,
  "inventory:read": STAFF_UP,
  "inventory:write": MANAGER_UP,
  "media:upload": MANAGER_UP,

  "customer:read": MANAGER_UP,
  "customer:write": MANAGER_UP,

  "promotion:manage": MANAGER_UP,
  "review:moderate": MANAGER_UP,
  "content:write": MANAGER_UP,
  "message:read": MANAGER_UP,

  "payment:read": MANAGER_UP,
  "payment:record_manual": MANAGER_UP,
  "refund:create": MANAGER_UP,
  "reconciliation:resolve": MANAGER_UP,
  "analytics:read": MANAGER_UP,

  "delivery:configure": ADMIN_ONLY,
  "settings:write": ADMIN_ONLY,
  "team:manage": ADMIN_ONLY,
  "audit:read": ADMIN_ONLY,
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

/** Unknown or missing roles are treated as the least privileged one. */
export function toRole(value: unknown): Role {
  return isRole(value) ? value : "customer";
}

export function isStaffRole(role: Role): boolean {
  return STAFF_ROLES.includes(role);
}

export function roleCan(role: Role, permission: Permission): boolean {
  return (PERMISSIONS[permission] as readonly Role[]).includes(role);
}

export function can(user: { role: Role } | null | undefined, permission: Permission): boolean {
  return Boolean(user) && roleCan(user!.role, permission);
}

// ── Better Auth admin plugin ────────────────────────────────────────────────
// The plugin's own endpoints (create user, set role, ban, revoke sessions) are restricted to admins.

export const ac = createAccessControl(defaultStatements);

export const authRoles = {
  customer: ac.newRole({ user: [], session: [] }),
  staff: ac.newRole({ user: [], session: [] }),
  manager: ac.newRole({ user: [], session: [] }),
  admin: ac.newRole({ ...adminAc.statements }),
};
