import "server-only";
import { cached, tags } from "@/server/cache";
import { col } from "@/server/db/mongo";
import type { ContentKey } from "@/modules/content/types";

/**
 * Read-only queries for the public content pages (/privacy, /terms, /delivery).
 * Cached under the same tags as the content itself, so publishing refreshes them together.
 */

async function readPublishedAt(key: ContentKey): Promise<Date | null> {
  const doc = await (await col("content")).findOne({ key }, { projection: { publishedAt: 1 } });
  return doc?.publishedAt ?? null;
}

const publishedAtCached = cached(readPublishedAt, ["content:publishedAt"], { tags: (key: ContentKey) => [tags.contentAll, tags.content(key)] });

/** When a content document was last published, or null while it is still the built-in default. */
export function getContentPublishedAt(key: ContentKey): Promise<Date | null> {
  return publishedAtCached(key);
}
