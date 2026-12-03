import type { OptionGroup, Product, Variant } from "@/modules/catalog/types";

/** Builders for in-memory catalogue data used by unit tests. */

export function variant(overrides: Partial<Variant> = {}): Variant {
  return { id: "v-8in", label: "8 inch", sku: "", price: 3_400_000, attributes: { sizeInches: 8 }, stock: 0, isDefault: true, isActive: true, ...overrides };
}

export function group(overrides: Partial<OptionGroup> & Pick<OptionGroup, "id" | "kind">): OptionGroup {
  return { key: overrides.id, label: overrides.id, helpText: "", required: false, priceDelta: 0, appliesToVariantIds: [], choices: [], ...overrides };
}

export function choice(id: string, priceDelta = 0, overrides: Partial<OptionGroup["choices"][number]> = {}): OptionGroup["choices"][number] {
  return { id, label: id, priceMode: "flat", priceDelta, isDefault: false, isActive: true, ...overrides };
}

export function product(overrides: Partial<Product> = {}): Product {
  const now = new Date("2026-12-01T09:00:00Z");
  const variants = overrides.variants ?? [variant(), variant({ id: "v-10in", label: "10 inch", price: 4_800_000, isDefault: false })];
  return {
    id: "64b000000000000000000001",
    slug: "test-cake",
    previousSlugs: [],
    name: "Test cake",
    tagline: "",
    shortDescription: "",
    description: "",
    type: "cake",
    categoryId: "64b0000000000000000000c1",
    categorySlug: "cakes",
    categoryName: "Cakes",
    status: "published",
    images: [],
    variants,
    optionGroups: [],
    minPrice: Math.min(...variants.map((entry) => entry.price)),
    maxPrice: Math.max(...variants.map((entry) => entry.price)),
    badges: { bestseller: false, isNew: false, featured: false, limited: false },
    availability: { mode: "made_to_order", lowStockThreshold: 5, leadTimeHours: 48, sameDayEligible: false, minQty: 1, maxQty: 10, qtyStep: 1, availableFrom: null, availableUntil: null },
    fulfilment: { pickup: true, delivery: true, excludedZoneIds: [] },
    ingredients: [],
    allergens: [],
    dietaryTags: [],
    storageNote: "",
    relatedProductIds: [],
    boughtTogetherIds: [],
    quoteOnly: false,
    rating: { average: 0, count: 0 },
    salesCount: 0,
    tags: [],
    seoTitle: "",
    seoDescription: "",
    position: 0,
    isSample: false,
    version: 1,
    publishedAt: now,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}
