import "server-only";
import { PrismaClient, Prisma } from "@prisma/client";

/** One Prisma client per server instance, reused across hot reloads in development. */
const globalForPrisma = globalThis as unknown as { __jhokoPrisma?: PrismaClient };

export const prisma: PrismaClient =
  globalForPrisma.__jhokoPrisma ??
  new PrismaClient({
    log: process.env.PRISMA_LOG_QUERIES ? ["query", "warn", "error"] : ["warn", "error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.__jhokoPrisma = prisma;

/** The client handed to callbacks inside `prisma.$transaction`. */
export type Tx = Prisma.TransactionClient;

export { Prisma };

/** True when an error is a unique-constraint violation, optionally on a specific field. */
export function isUniqueViolation(error: unknown, field?: string): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") return false;
  if (!field) return true;
  const target = error.meta?.target;
  if (Array.isArray(target)) return target.includes(field);
  return typeof target === "string" && target.includes(field);
}

/**
 * Takes a transaction-scoped advisory lock derived from a string key.
 * Everyone asking for the same key waits in line until the holder's transaction ends.
 */
export async function advisoryLock(tx: Tx, key: string): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
}
