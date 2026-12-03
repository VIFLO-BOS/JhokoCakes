import "server-only";
import { prisma } from "@/server/db/prisma";
import { env } from "@/server/env";
import { logger } from "@/server/logger";
import { sha256 } from "@/server/request";

/**
 * Fixed-window rate limiting backed by PostgreSQL (ARCHITECTURE §4.2).
 * Works across serverless instances without a separate cache server.
 * Limited endpoints are low-volume (sign-in is handled by Better Auth's own limiter).
 */

export type RateLimitRule = { limit: number; windowSeconds: number };

export type RateLimitResult = { allowed: boolean; remaining: number; retryAfterSeconds: number };

/** Off only outside production, and only when explicitly requested (automated end-to-end runs). */
function disabled(): boolean {
  return !env.isProduction && process.env.DISABLE_RATE_LIMITS === "true";
}

/**
 * Counts one attempt against `scope` for `subject` (an IP address, account id, or email).
 * The subject is hashed before it is stored.
 */
export async function rateLimit(scope: string, subject: string, rule: RateLimitRule): Promise<RateLimitResult> {
  if (disabled()) return { allowed: true, remaining: rule.limit, retryAfterSeconds: 0 };

  const windowMs = rule.windowSeconds * 1000;
  const now = Date.now();
  const windowStart = new Date(Math.floor(now / windowMs) * windowMs);
  const key = `${scope}:${sha256(subject).slice(0, 32)}`;

  try {
    const rows = await prisma.$queryRaw<{ count: number }[]>`
      INSERT INTO "rate_limit_buckets" ("key", "windowStart", "count")
      VALUES (${key}, ${windowStart}, 1)
      ON CONFLICT ("key", "windowStart")
      DO UPDATE SET "count" = "rate_limit_buckets"."count" + 1
      RETURNING "count"`;
    const count = Number(rows[0]?.count ?? 1);
    const retryAfterSeconds = Math.max(1, Math.ceil((windowStart.getTime() + windowMs - now) / 1000));
    return { allowed: count <= rule.limit, remaining: Math.max(0, rule.limit - count), retryAfterSeconds };
  } catch (error) {
    // If the limiter itself fails, let the request through: a broken limiter must not take the shop down.
    logger.error("rate_limit.failed", { scope, error });
    return { allowed: true, remaining: 0, retryAfterSeconds: 0 };
  }
}

/** Removes counters older than a day. Called by the daily maintenance job. */
export async function purgeRateLimitBuckets(): Promise<number> {
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const result = await prisma.rateLimitBucket.deleteMany({ where: { windowStart: { lt: cutoff } } });
  return result.count;
}

/** Named rules so limits are consistent and easy to review in one place. */
export const RATE_LIMITS = {
  cartWrite: { limit: 60, windowSeconds: 60 },
  couponCheck: { limit: 10, windowSeconds: 60 },
  checkout: { limit: 8, windowSeconds: 60 * 5 },
  paymentRetry: { limit: 6, windowSeconds: 60 * 5 },
  trackOrder: { limit: 8, windowSeconds: 60 * 5 },
  contactForm: { limit: 4, windowSeconds: 60 * 10 },
  newsletter: { limit: 5, windowSeconds: 60 * 10 },
  inquiry: { limit: 4, windowSeconds: 60 * 30 },
  uploadSign: { limit: 20, windowSeconds: 60 * 10 },
  review: { limit: 6, windowSeconds: 60 * 10 },
  quoteResponse: { limit: 10, windowSeconds: 60 * 5 },
  staffWrite: { limit: 120, windowSeconds: 60 },
  refund: { limit: 10, windowSeconds: 60 * 10 },
} as const satisfies Record<string, RateLimitRule>;
