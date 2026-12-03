import "server-only";
import { revalidateTag, unstable_cache } from "next/cache";
import { logger } from "@/server/logger";

/**
 * Tagged caching for catalogue, content and settings reads (ARCHITECTURE §15.2).
 *
 * `cached()` wraps Next.js's data cache with two additions:
 *   - Dates survive. The data cache stores JSON, which would turn Dates into strings;
 *     values are encoded on the way in and restored on the way out.
 *   - It works outside Next.js. Scripts and tests call the underlying function directly.
 *
 * Every admin write calls `invalidate()` with exactly the tags it affects.
 */

/** Cache tags. Use these helpers so reads and writes can never disagree on spelling. */
export const tags = {
  settings: "settings",
  categories: "categories",
  products: "products",
  product: (slug: string) => `product:${slug}`,
  content: (key: string) => `content:${key}`,
  contentAll: "content",
  delivery: "delivery",
  testimonials: "testimonials",
  faqs: "faqs",
  gallery: "gallery",
  reviews: (productId: string) => `reviews:${productId}`,
} as const;

/** Safety net: even without an explicit invalidation, cached data is at most this old. */
const DEFAULT_REVALIDATE_SECONDS = 60 * 60;

type Encoded = unknown;

function encode(value: unknown): Encoded {
  if (value instanceof Date) return { $date: value.toISOString() };
  if (Array.isArray(value)) return value.map(encode);
  if (value && typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(value as Record<string, unknown>)) {
      if (inner !== undefined) output[key] = encode(inner);
    }
    return output;
  }
  return value;
}

function decode(value: Encoded): unknown {
  if (Array.isArray(value)) return value.map(decode);
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record);
    if (keys.length === 1 && keys[0] === "$date" && typeof record.$date === "string") return new Date(record.$date);
    const output: Record<string, unknown> = {};
    for (const key of keys) output[key] = decode(record[key]);
    return output;
  }
  return value;
}

/** True inside the Next.js server (including builds), false in scripts and tests. */
function insideNext(): boolean {
  return Boolean(process.env.NEXT_RUNTIME);
}

export function cached<Args extends unknown[], Result>(
  fn: (...args: Args) => Promise<Result>,
  keyParts: string[],
  options: { tags: string[] | ((...args: Args) => string[]); revalidate?: number },
): (...args: Args) => Promise<Result> {
  return async (...args: Args): Promise<Result> => {
    if (!insideNext()) return fn(...args);
    const tagList = typeof options.tags === "function" ? options.tags(...args) : options.tags;
    const run = unstable_cache(async (...inner: Args) => encode(await fn(...inner)), keyParts, {
      tags: tagList,
      revalidate: options.revalidate ?? DEFAULT_REVALIDATE_SECONDS,
    });
    return decode(await run(...args)) as Result;
  };
}

/** Marks cached data stale. Safe to call from scripts and tests, where it does nothing. */
export function invalidate(...tagList: string[]): void {
  if (!insideNext()) return;
  for (const tag of tagList) {
    try {
      revalidateTag(tag);
    } catch (error) {
      // revalidateTag throws when called during rendering. Invalidation belongs in actions and handlers.
      logger.warn("cache.invalidate_failed", { tag, error });
    }
  }
}

export const __test = { encode, decode };
