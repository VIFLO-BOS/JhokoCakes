import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";
import { env } from "@/server/env";

/** Small request and crypto helpers shared across the server. */

/** Best available client address. Behind Vercel this is the first entry of x-forwarded-for. */
export async function clientIp(): Promise<string> {
  const list = await headers();
  const forwarded = list.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return list.get("x-real-ip")?.trim() || "unknown";
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** A URL-safe random token with `bytes` bytes of entropy (32 bytes = 256 bits). */
export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

/**
 * A private-link token derived from the server secret, so it can be rebuilt whenever a link is
 * needed (order emails sent days later) without storing the token itself.
 * 256 bits; unguessable without the secret; different for every purpose and id.
 */
export function derivedToken(purpose: "order" | "inquiry" | "quotation" | "newsletter" | "media", id: string): string {
  return createHmac("sha256", env.BETTER_AUTH_SECRET).update(`jhoko:${purpose}:${id}`).digest("base64url");
}

/** True when `token` is the derived token for this purpose and id. Constant-time. */
export function verifyDerivedToken(purpose: Parameters<typeof derivedToken>[0], id: string, token: string | null | undefined): boolean {
  if (!token || token.length > 100) return false;
  return safeEqual(derivedToken(purpose, id), token);
}

/** Constant-time comparison of two strings of any length. */
export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/** Short random id for embedded items (variants, option choices, addresses, messages). */
export function shortId(length = 10): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = randomBytes(length);
  let output = "";
  for (let index = 0; index < length; index += 1) output += alphabet[(bytes[index] ?? 0) % alphabet.length];
  return output;
}

/**
 * A human-friendly reference such as JC-261201-48271: prefix, business date, five random digits.
 * Not sequential, so it does not reveal order volume. Callers retry on a unique-constraint clash.
 */
export function makeReference(prefix: string, dateKey: string): string {
  const compact = dateKey.slice(2).replace(/-/g, "");
  const digits = (randomBytes(4).readUInt32BE(0) % 90000) + 10000;
  return `${prefix}-${compact}-${digits}`;
}
