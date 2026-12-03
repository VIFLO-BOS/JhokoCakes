import "server-only";
import { verifyPassword } from "better-auth/crypto";
import { errors } from "@/lib/result";
import { prisma } from "@/server/db/prisma";

/**
 * Re-authentication for sensitive staff actions such as refunds (ARCHITECTURE §10.9, §19.1 #15):
 * the signed-in member of staff types their own password again and it is checked against their
 * email-and-password credential.
 */
export async function isOwnPassword(userId: string, password: string): Promise<boolean> {
  if (!password || password.length > 128) return false;
  const credential = await prisma.account.findFirst({ where: { userId, providerId: "credential" }, select: { password: true } });
  if (!credential?.password) return false;
  return verifyPassword({ hash: credential.password, password });
}

/** Throws a field error on `password` unless it is the signed-in person's own password. */
export async function requireOwnPassword(userId: string, password: string, field = "password"): Promise<void> {
  if (!(await isOwnPassword(userId, password))) {
    throw errors.invalid("That password is not right.", { [field]: ["That password is not right. Enter the password you sign in with."] });
  }
}
