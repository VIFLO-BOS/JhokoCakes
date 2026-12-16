import { z } from "zod";
import { MAX_AMOUNT_KOBO } from "@/lib/money";

/**
 * Catalogue types shared by server and browser. No server-only imports here.
 * Stored documents use the same shapes with `_id` in place of `id` (see server/db/collections.ts).
 * References between documents are stored as strings.
 */

export const PRODUCT_TYPES = ["cake", "small_chops", "drink", "other"] as const;
export type ProductType = (typeof PRODUCT_TYPES)[number];

export const PRODUCT_TYPE_LABELS: Record<ProductType, string> = {
  cake: "Cake",
  small_chops: "Small chops",
  drink: "Drink",
  other: "Other",
};

export const PRODUCT_STATUSES = ["draft", "published", "archived"] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export const OPTION_KINDS = ["single", "multi", "colour", "text", "number", "image"] as const;
export type OptionKind = (typeof OPTION_KINDS)[number];

export const OPTION_KIND_LABELS: Record<OptionKind, string> = {
  single: "Choose one",
  multi: "Choose several",
  colour: "Colour swatches",
  text: "Written text",
  number: "Number",
  image: "Reference images",
};

export const AVAILABILITY_MODES = ["made_to_order", "stocked", "unavailable"] as const;
export type AvailabilityMode = (typeof AVAILABILITY_MODES)[number];

export const PRICE_MODES = ["flat", "percent"] as const;
export type PriceMode = (typeof PRICE_MODES)[number];

const amount = z.number().int().min(0).max(MAX_AMOUNT_KOBO);
const shortId = z.string().min(1).max(40);

// ── Images ──────────────────────────────────────────────────────────────────

export const mediaImageSchema = z.object({
  /** "cloudinary" in production; "local" for development uploads and seeded samples. */
  provider: z.enum(["cloudinary", "local"]),
  publicId: z.string().min(1).max(300),
  width: z.number().int().positive().max(20000),
  height: z.number().int().positive().max(20000),
  alt: z.string().max(200).default(""),
  /** Shown as the placeholder while the image loads. */
  dominantColour: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
  /** Where the subject sits vertically, 0 (top) to 100 (bottom). Keeps it in view when the image is cropped. Default 50. */
  focusY: z.number().int().min(0).max(100).optional(),
});
export type MediaImage = z.infer<typeof mediaImageSchema>;

// ── Categories ──────────────────────────────────────────────────────────────

export const CATEGORY_GLYPHS = ["cake", "chops", "drink", "gift", "sparkle"] as const;
export type CategoryGlyph = (typeof CATEGORY_GLYPHS)[number];

export const categorySchema = z.object({
  id: z.string(),
  slug: z.string().min(1).max(80),
  name: z.string().min(1).max(80),
  description: z.string().max(400).default(""),
  /** Which product type new products in this category default to. */
  defaultProductType: z.enum(PRODUCT_TYPES).default("other"),
  glyph: z.enum(CATEGORY_GLYPHS).default("sparkle"),
  image: mediaImageSchema.nullable().default(null),
  position: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
  seoTitle: z.string().max(70).default(""),
  seoDescription: z.string().max(170).default(""),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type Category = z.infer<typeof categorySchema>;

export const categoryInputSchema = z.object({
  name: z.string().trim().min(2, "Give the category a name").max(80),
  slug: z
    .string()
    .trim()
    .max(80)
    .regex(/^[a-z0-9-]*$/, "Use lowercase letters, numbers and hyphens only")
    .optional()
    .default(""),
  description: z.string().trim().max(400).default(""),
  defaultProductType: z.enum(PRODUCT_TYPES).default("other"),
  glyph: z.enum(CATEGORY_GLYPHS).default("sparkle"),
  image: mediaImageSchema.nullable().default(null),
  isActive: z.boolean().default(true),
  seoTitle: z.string().trim().max(70).default(""),
  seoDescription: z.string().trim().max(170).default(""),
});
export type CategoryInput = z.infer<typeof categoryInputSchema>;

// ── Variants ────────────────────────────────────────────────────────────────

/** Whichever of these apply to the product. All are optional and informational. */
export const variantAttributesSchema = z.object({
  sizeInches: z.number().positive().max(60).optional(),
  servings: z.number().int().positive().max(5000).optional(),
  tiers: z.number().int().positive().max(12).optional(),
  pieces: z.number().int().positive().max(100000).optional(),
  trayCount: z.number().int().positive().max(1000).optional(),
  guests: z.number().int().positive().max(100000).optional(),
  volumeMl: z.number().int().positive().max(100000).optional(),
  packSize: z.number().int().positive().max(10000).optional(),
});
export type VariantAttributes = z.infer<typeof variantAttributesSchema>;

export const variantSchema = z.object({
  id: shortId,
  label: z.string().trim().min(1, "Name this size or pack").max(80),
  sku: z.string().trim().max(40).default(""),
  /** Full price of this variant in kobo. */
  price: amount,
  attributes: variantAttributesSchema.default({}),
  /** Units on hand. Only used when the product's availability mode is "stocked". */
  stock: z.number().int().min(0).max(1_000_000).default(0),
  isDefault: z.boolean().default(false),
  isActive: z.boolean().default(true),
});
export type Variant = z.infer<typeof variantSchema>;

// ── Option groups (customisation) ───────────────────────────────────────────

export const optionChoiceSchema = z.object({
  id: shortId,
  label: z.string().trim().min(1, "Name this choice").max(80),
  /** "flat": kobo added to the unit price. "percent": whole percent of the variant price added. */
  priceMode: z.enum(PRICE_MODES).default("flat"),
  priceDelta: z.number().int().min(0).max(MAX_AMOUNT_KOBO).default(0),
  /** Hex colour, for the "colour" kind. */
  swatch: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
  isDefault: z.boolean().default(false),
  isActive: z.boolean().default(true),
});
export type OptionChoice = z.infer<typeof optionChoiceSchema>;

export const optionGroupSchema = z.object({
  id: shortId,
  /** Stable machine name used in order snapshots, e.g. "flavour". */
  key: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .regex(/^[a-z0-9_]+$/, "Use lowercase letters, numbers and underscores"),
  label: z.string().trim().min(1, "Name this option").max(80),
  helpText: z.string().trim().max(200).default(""),
  kind: z.enum(OPTION_KINDS),
  required: z.boolean().default(false),
  /** multi / colour: fewest and most choices. number: lowest and highest value. image: most files. */
  min: z.number().int().min(0).max(100000).optional(),
  max: z.number().int().min(1).max(100000).optional(),
  /** text: longest allowed text. */
  maxLength: z.number().int().min(1).max(1000).optional(),
  /** text / number / image: kobo added to the unit price when the customer fills this in. */
  priceDelta: z.number().int().min(0).max(MAX_AMOUNT_KOBO).default(0),
  /** Empty means the group applies to every variant. */
  appliesToVariantIds: z.array(shortId).default([]),
  choices: z.array(optionChoiceSchema).max(60).default([]),
  /** Template this group was copied from, for traceability only. */
  templateId: z.string().optional(),
});
export type OptionGroup = z.infer<typeof optionGroupSchema>;

/** Rules an option group must meet beyond its field types. The product editor and option templates share them. */
export function optionGroupProblems(group: Pick<OptionGroup, "kind" | "choices" | "min" | "max">): { path: "choices" | "max"; message: string }[] {
  const problems: { path: "choices" | "max"; message: string }[] = [];
  const needsChoices = group.kind === "single" || group.kind === "multi" || group.kind === "colour";
  if (needsChoices && !group.choices.some((choice) => choice.isActive)) problems.push({ path: "choices", message: "Add at least one choice" });
  if (group.min !== undefined && group.max !== undefined && group.min > group.max) problems.push({ path: "max", message: "Maximum must be at least the minimum" });
  return problems;
}

/** An option group saved as a reusable template: held to the same rules as one inside a product. */
export const optionTemplateGroupSchema = optionGroupSchema.superRefine((group, ctx) => {
  for (const problem of optionGroupProblems(group)) ctx.addIssue({ code: "custom", path: [problem.path], message: problem.message });
});

export const optionTemplateSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(2).max(80),
  group: optionGroupSchema,
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type OptionTemplate = z.infer<typeof optionTemplateSchema>;

// ── Products ────────────────────────────────────────────────────────────────

export const availabilitySchema = z.object({
  mode: z.enum(AVAILABILITY_MODES).default("made_to_order"),
  lowStockThreshold: z.number().int().min(0).max(100000).default(5),
  /** Hours of notice needed before this product can be collected or delivered. */
  leadTimeHours: z.number().int().min(0).max(24 * 60).default(24),
  sameDayEligible: z.boolean().default(false),
  minQty: z.number().int().min(1).max(10000).default(1),
  maxQty: z.number().int().min(1).max(10000).default(20),
  qtyStep: z.number().int().min(1).max(1000).default(1),
  /** Seasonal window, as calendar dates ("YYYY-MM-DD"). */
  availableFrom: z.string().nullable().default(null),
  availableUntil: z.string().nullable().default(null),
});
export type Availability = z.infer<typeof availabilitySchema>;

export const fulfilmentRulesSchema = z.object({
  pickup: z.boolean().default(true),
  delivery: z.boolean().default(true),
  /** Delivery zone ids this product cannot be sent to. */
  excludedZoneIds: z.array(z.string()).default([]),
});

export const badgesSchema = z.object({
  bestseller: z.boolean().default(false),
  isNew: z.boolean().default(false),
  featured: z.boolean().default(false),
  limited: z.boolean().default(false),
});

export const productSchema = z.object({
  id: z.string(),
  slug: z.string().min(1).max(80),
  /** Earlier slugs, kept so old links redirect. */
  previousSlugs: z.array(z.string()).default([]),
  name: z.string().min(1).max(120),
  tagline: z.string().max(120).default(""),
  shortDescription: z.string().max(240).default(""),
  /** Plain text with blank lines between paragraphs. Never HTML. */
  description: z.string().max(6000).default(""),
  type: z.enum(PRODUCT_TYPES),
  categoryId: z.string(),
  categorySlug: z.string(),
  categoryName: z.string(),
  status: z.enum(PRODUCT_STATUSES).default("draft"),
  images: z.array(mediaImageSchema).max(12).default([]),
  variants: z.array(variantSchema).min(1).max(40),
  optionGroups: z.array(optionGroupSchema).max(30).default([]),
  /** Lowest active variant price. Maintained on save; used for sorting and "From ₦…". */
  minPrice: amount,
  maxPrice: amount,
  badges: badgesSchema.default({ bestseller: false, isNew: false, featured: false, limited: false }),
  availability: availabilitySchema,
  fulfilment: fulfilmentRulesSchema.default({ pickup: true, delivery: true, excludedZoneIds: [] }),
  ingredients: z.array(z.string().max(80)).max(60).default([]),
  allergens: z.array(z.string().max(60)).max(30).default([]),
  dietaryTags: z.array(z.string().max(40)).max(20).default([]),
  storageNote: z.string().max(400).default(""),
  relatedProductIds: z.array(z.string()).max(12).default([]),
  boughtTogetherIds: z.array(z.string()).max(6).default([]),
  /** Sold only through a quotation; cannot be added to the cart. */
  quoteOnly: z.boolean().default(false),
  /** Derived from approved reviews; rebuildable. */
  rating: z.object({ average: z.number().min(0).max(5), count: z.number().int().min(0) }).default({ average: 0, count: 0 }),
  /** Derived from paid order items; rebuildable. */
  salesCount: z.number().int().min(0).default(0),
  tags: z.array(z.string().max(40)).max(30).default([]),
  seoTitle: z.string().max(70).default(""),
  seoDescription: z.string().max(170).default(""),
  position: z.number().int().min(0).default(0),
  /** True for seeded sample products; shown to staff so samples are easy to find and replace. */
  isSample: z.boolean().default(false),
  /** Incremented on every save. */
  version: z.number().int().min(1).default(1),
  publishedAt: z.date().nullable().default(null),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type Product = z.infer<typeof productSchema>;

/** What the admin product editor submits. Derived fields are computed on the server. */
export const productInputSchema = z
  .object({
    name: z.string().trim().min(2, "Give the product a name").max(120),
    slug: z
      .string()
      .trim()
      .max(80)
      .regex(/^[a-z0-9-]*$/, "Use lowercase letters, numbers and hyphens only")
      .optional()
      .default(""),
    tagline: z.string().trim().max(120).default(""),
    shortDescription: z.string().trim().max(240).default(""),
    description: z.string().trim().max(6000).default(""),
    type: z.enum(PRODUCT_TYPES),
    categoryId: z.string().min(1, "Choose a category"),
    images: z.array(mediaImageSchema).max(12).default([]),
    variants: z.array(variantSchema).min(1, "Add at least one size or pack").max(40),
    optionGroups: z.array(optionGroupSchema).max(30).default([]),
    badges: badgesSchema.default({ bestseller: false, isNew: false, featured: false, limited: false }),
    availability: availabilitySchema,
    fulfilment: fulfilmentRulesSchema.default({ pickup: true, delivery: true, excludedZoneIds: [] }),
    ingredients: z.array(z.string().trim().min(1).max(80)).max(60).default([]),
    allergens: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
    dietaryTags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
    storageNote: z.string().trim().max(400).default(""),
    relatedProductIds: z.array(z.string()).max(12).default([]),
    boughtTogetherIds: z.array(z.string()).max(6).default([]),
    quoteOnly: z.boolean().default(false),
    tags: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
    seoTitle: z.string().trim().max(70).default(""),
    seoDescription: z.string().trim().max(170).default(""),
  })
  .superRefine((value, ctx) => {
    const variantIds = new Set<string>();
    value.variants.forEach((variant, index) => {
      if (variantIds.has(variant.id)) ctx.addIssue({ code: "custom", path: ["variants", index, "id"], message: "Duplicate variant" });
      variantIds.add(variant.id);
    });
    if (!value.variants.some((variant) => variant.isActive)) {
      ctx.addIssue({ code: "custom", path: ["variants"], message: "At least one size or pack must be active" });
    }
    if (value.availability.minQty > value.availability.maxQty) {
      ctx.addIssue({ code: "custom", path: ["availability", "maxQty"], message: "Maximum quantity must be at least the minimum" });
    }
    if (!value.fulfilment.pickup && !value.fulfilment.delivery) {
      ctx.addIssue({ code: "custom", path: ["fulfilment"], message: "Allow pickup, delivery, or both" });
    }
    const groupKeys = new Set<string>();
    value.optionGroups.forEach((group, index) => {
      if (groupKeys.has(group.key)) ctx.addIssue({ code: "custom", path: ["optionGroups", index, "key"], message: "Each option needs a different key" });
      groupKeys.add(group.key);
      for (const problem of optionGroupProblems(group)) {
        ctx.addIssue({ code: "custom", path: ["optionGroups", index, problem.path], message: problem.message });
      }
      for (const variantId of group.appliesToVariantIds) {
        if (!variantIds.has(variantId)) {
          ctx.addIssue({ code: "custom", path: ["optionGroups", index, "appliesToVariantIds"], message: "Refers to a size that no longer exists" });
        }
      }
    });
  });
export type ProductInput = z.infer<typeof productInputSchema>;

// ── Lightweight shapes for lists and cards ──────────────────────────────────

/** Everything a product card needs, and nothing more. */
export type ProductCardData = {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  shortDescription: string;
  type: ProductType;
  categorySlug: string;
  categoryName: string;
  images: MediaImage[];
  minPrice: number;
  maxPrice: number;
  badges: Product["badges"];
  availabilityMode: AvailabilityMode;
  /** True when a stocked product has no units left in any active variant. */
  soldOut: boolean;
  /** True when the product can be added straight from the card: no required choices. */
  quickAdd: boolean;
  defaultVariantId: string | null;
  quoteOnly: boolean;
  rating: { average: number; count: number };
};

export const SORT_OPTIONS = ["featured", "newest", "price-asc", "price-desc", "popular", "rating"] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];

export const SORT_LABELS: Record<SortOption, string> = {
  featured: "Featured",
  newest: "Newest",
  "price-asc": "Price: low to high",
  "price-desc": "Price: high to low",
  popular: "Most ordered",
  rating: "Top rated",
};

export type ProductListFilters = {
  categorySlug?: string;
  type?: ProductType;
  query?: string;
  minPrice?: number;
  maxPrice?: number;
  bestseller?: boolean;
  isNew?: boolean;
  featured?: boolean;
  availableOnly?: boolean;
  sort?: SortOption;
  page?: number;
  pageSize?: number;
};

export type Paginated<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
};
