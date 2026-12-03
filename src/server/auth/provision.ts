import "server-only";
import { randomBytes } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { errors } from "@/lib/result";
import { prisma } from "@/server/db/prisma";
import { type Role } from "@/server/auth/permissions";

/**
 * Creating accounts from the server side: the first admin (script), seeded development
 * accounts, and staff invited from the dashboard. Public sign-up never comes through here
 * and can never produce a staff role.
 */

function newAccountId(): string {
  return randomBytes(16).toString("hex");
}

export type ProvisionInput = { name: string; email: string; password: string; role: Role; emailVerified?: boolean };

/** Creates an email-and-password account with a role. Fails if the email is already registered. */
export async function provisionAccount(input: ProvisionInput): Promise<{ id: string; email: string }> {
  const email = input.email.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw errors.invalid("Enter a valid email address.", { email: ["Enter a valid email address."] });
  if (input.password.length < 10) throw errors.invalid("The password must be at least 10 characters.", { password: ["Use at least 10 characters."] });
  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) throw errors.conflict("An account with that email address already exists.");

  const id = newAccountId();
  const password = await hashPassword(input.password);
  await prisma.$transaction([
    prisma.user.create({ data: { id, name: input.name.trim(), email, emailVerified: input.emailVerified ?? false, role: input.role } }),
    prisma.account.create({ data: { id: newAccountId(), accountId: id, providerId: "credential", userId: id, password } }),
  ]);
  return { id, email };
}

/** Creates the account if the email is free; otherwise updates its role. Used by seeding. */
export async function ensureAccount(input: ProvisionInput): Promise<{ id: string; created: boolean }> {
  const email = input.email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) {
    await prisma.user.update({ where: { id: existing.id }, data: { role: input.role, name: input.name } });
    return { id: existing.id, created: false };
  }
  const created = await provisionAccount(input);
  return { id: created.id, created: true };
}

/** A random password nobody is told: the invited person sets their own through the reset link. */
export function unguessablePassword(): string {
  return randomBytes(24).toString("base64url");
}
