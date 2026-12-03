/**
 * The three core collections. Each has an editorial landing page (/cakes, /small-chops, /drinks)
 * beside its filterable listing (/shop/cakes…), and a content document "collection:<slug>".
 */
export const COLLECTION_SLUGS = ["cakes", "small-chops", "drinks"] as const;
export type CollectionSlug = (typeof COLLECTION_SLUGS)[number];

export function isCollectionSlug(slug: string): slug is CollectionSlug {
  return (COLLECTION_SLUGS as readonly string[]).includes(slug);
}

/** Fallback names, used only if the category has been removed and the content has no eyebrow. */
export const COLLECTION_LABELS: Record<CollectionSlug, string> = { cakes: "Cakes", "small-chops": "Small chops", drinks: "Drinks" };
