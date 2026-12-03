import "server-only";
import { prisma, type Tx } from "@/server/db/prisma";
import { logger } from "@/server/logger";
import type { SessionUser } from "@/server/auth/session";

/**
 * Permanent record of staff actions that change data (ARCHITECTURE §19.2).
 * Pass `tx` to write the entry in the same transaction as the change it describes.
 */

export type AuditEntry = {
  actor: Pick<SessionUser, "id" | "email" | "role"> | null;
  /** Dotted verb, e.g. "product.update", "refund.create", "team.set_role". */
  action: string;
  entityType: string;
  entityId?: string | null;
  /** One sentence a person can read in the audit list. */
  summary?: string;
  /** Before/after values or other structured detail. Never secrets. */
  changes?: Record<string, unknown>;
  ip?: string;
};

export async function audit(entry: AuditEntry, tx?: Tx): Promise<void> {
  const client = tx ?? prisma;
  try {
    await client.auditLog.create({
      data: {
        actorId: entry.actor?.id ?? null,
        actorEmail: entry.actor?.email ?? null,
        actorRole: entry.actor?.role ?? null,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId ?? null,
        summary: entry.summary ?? null,
        changes: entry.changes ? (JSON.parse(JSON.stringify(entry.changes)) as object) : undefined,
        ip: entry.ip ?? null,
      },
    });
  } catch (error) {
    // Inside a transaction the failure must propagate so the change is not committed unrecorded.
    if (tx) throw error;
    logger.error("audit.write_failed", { action: entry.action, error });
  }
}
