import type { UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import type { OptionGroup, Product, ProductInput, ProductType, Variant, VariantAttributes, productInputSchema } from "@/modules/catalog/types";

/** Types and helpers shared by the product editor's parts. Browser-safe. */

export type ProductFormValues = z.input<typeof productInputSchema>;
export type ProductForm = UseFormReturn<ProductFormValues, unknown, ProductInput>;

export type CategoryOption = { id: string; name: string; defaultProductType: ProductType };
export type ZoneOption = { id: string; name: string; isActive: boolean };
export type ProductOption = { id: string; name: string; status: Product["status"]; categoryName: string };
export type TemplateOption = { id: string; name: string; group: OptionGroup };

/** What the edit page hands the editor about the saved product. */
export type EditorProduct = {
  id: string;
  slug: string;
  status: Product["status"];
  version: number;
  isSample: boolean;
  updatedAt: Date;
  values: ProductFormValues;
};

/** Short random ids for variants, option groups and choices. */
export function shortId(): string {
  return crypto.randomUUID().slice(0, 10);
}

/** Which size attributes make sense for each product type, in display order. */
export const ATTRIBUTES_BY_TYPE: Record<ProductType, (keyof VariantAttributes)[]> = {
  cake: ["sizeInches", "servings", "tiers"],
  small_chops: ["pieces", "trayCount", "guests"],
  drink: ["volumeMl", "packSize"],
  other: ["servings", "pieces"],
};

export const ATTRIBUTE_LABELS: Record<keyof VariantAttributes, { label: string; step?: number }> = {
  sizeInches: { label: "Size (inches)", step: 0.5 },
  servings: { label: "Servings" },
  tiers: { label: "Tiers" },
  pieces: { label: "Pieces" },
  trayCount: { label: "Trays" },
  guests: { label: "Guests" },
  volumeMl: { label: "Bottle size (ml)" },
  packSize: { label: "Bottles per pack" },
};

export function blankVariant(isDefault = false): ProductFormValues["variants"][number] {
  return { id: shortId(), label: "", sku: "", price: 0, attributes: {}, stock: 0, isDefault, isActive: true };
}

export function blankChoice(): NonNullable<OptionGroup["choices"]>[number] {
  return { id: shortId(), label: "", priceMode: "flat", priceDelta: 0, isDefault: false, isActive: true };
}

export function blankGroup(): OptionGroup {
  return { id: shortId(), key: "", label: "", helpText: "", kind: "single", required: false, priceDelta: 0, appliesToVariantIds: [], choices: [blankChoice()] };
}

/** A machine key from a label: "Cake flavour" → "cake_flavour". */
export function keyFromLabel(label: string): string {
  return label
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
}

/** `base`, or `base_2`, `base_3`… whichever is not in `taken`. */
export function uniqueKey(base: string, taken: string[]): string {
  const root = base || "option";
  if (!taken.includes(root)) return root;
  for (let attempt = 2; attempt < 100; attempt += 1) {
    const candidate = `${root.slice(0, 36)}_${attempt}`;
    if (!taken.includes(candidate)) return candidate;
  }
  return `${root.slice(0, 29)}_${shortId()}`;
}

/** A copy of a template's group with fresh ids, ready to attach to this product. */
export function groupFromTemplate(template: TemplateOption, takenKeys: string[]): OptionGroup {
  return {
    ...template.group,
    id: shortId(),
    key: uniqueKey(template.group.key, takenKeys),
    appliesToVariantIds: [],
    templateId: template.id,
    choices: template.group.choices.map((choice) => ({ ...choice, id: shortId() })),
  };
}

export function blankProductValues(category: CategoryOption | undefined): ProductFormValues {
  return {
    name: "",
    slug: "",
    tagline: "",
    shortDescription: "",
    description: "",
    type: category?.defaultProductType ?? "cake",
    categoryId: category?.id ?? "",
    images: [],
    variants: [blankVariant(true)],
    optionGroups: [],
    badges: { bestseller: false, isNew: false, featured: false, limited: false },
    availability: { mode: "made_to_order", lowStockThreshold: 5, leadTimeHours: 24, sameDayEligible: false, minQty: 1, maxQty: 20, qtyStep: 1, availableFrom: null, availableUntil: null },
    fulfilment: { pickup: true, delivery: true, excludedZoneIds: [] },
    ingredients: [],
    allergens: [],
    dietaryTags: [],
    storageNote: "",
    relatedProductIds: [],
    boughtTogetherIds: [],
    quoteOnly: false,
    tags: [],
    seoTitle: "",
    seoDescription: "",
  };
}

/** The editable part of a saved product. */
export function productToValues(product: Product): ProductFormValues {
  return {
    name: product.name,
    slug: product.slug,
    tagline: product.tagline,
    shortDescription: product.shortDescription,
    description: product.description,
    type: product.type,
    categoryId: product.categoryId,
    images: product.images,
    variants: product.variants,
    optionGroups: product.optionGroups,
    badges: product.badges,
    availability: product.availability,
    fulfilment: product.fulfilment,
    ingredients: product.ingredients,
    allergens: product.allergens,
    dietaryTags: product.dietaryTags,
    storageNote: product.storageNote,
    relatedProductIds: product.relatedProductIds,
    boughtTogetherIds: product.boughtTogetherIds,
    quoteOnly: product.quoteOnly,
    tags: product.tags,
    seoTitle: product.seoTitle,
    seoDescription: product.seoDescription,
  };
}

/**
 * Tidies a valid form value before it is sent: keeps only the size attributes that suit the type,
 * makes exactly one active size the default, and drops stock counts when stock is not tracked.
 */
export function prepareForSave(values: ProductInput): ProductInput {
  const allowed = new Set(ATTRIBUTES_BY_TYPE[values.type]);
  const chosen = values.variants.find((variant) => variant.isActive && variant.isDefault) ?? values.variants.find((variant) => variant.isActive);
  const variants: Variant[] = values.variants.map((variant) => ({
    ...variant,
    attributes: Object.fromEntries(Object.entries(variant.attributes).filter(([key, value]) => allowed.has(key as keyof VariantAttributes) && value !== undefined)) as VariantAttributes,
    isDefault: variant.id === chosen?.id,
  }));
  return { ...values, variants };
}

export const EDITOR_TABS = [
  { key: "basics", label: "Basics" },
  { key: "photos", label: "Photos" },
  { key: "sizes", label: "Sizes and prices" },
  { key: "options", label: "Options" },
  { key: "availability", label: "Availability" },
  { key: "fulfilment", label: "Fulfilment" },
  { key: "details", label: "Details" },
  { key: "merchandising", label: "Merchandising" },
  { key: "seo", label: "Search listing" },
] as const;

export type EditorTab = (typeof EDITOR_TABS)[number]["key"];

/** The tab that holds each top-level field, so an error can bring its tab forward. */
export const TAB_OF_FIELD: Record<keyof ProductFormValues, EditorTab> = {
  name: "basics",
  slug: "basics",
  tagline: "basics",
  shortDescription: "basics",
  description: "basics",
  type: "basics",
  categoryId: "basics",
  images: "photos",
  variants: "sizes",
  optionGroups: "options",
  availability: "availability",
  fulfilment: "fulfilment",
  ingredients: "details",
  allergens: "details",
  dietaryTags: "details",
  tags: "details",
  storageNote: "details",
  badges: "merchandising",
  relatedProductIds: "merchandising",
  boughtTogetherIds: "merchandising",
  quoteOnly: "merchandising",
  seoTitle: "seo",
  seoDescription: "seo",
};

/** Tabs holding at least one of the given top-level field names, in tab order. */
export function tabsWithErrors(fields: string[]): EditorTab[] {
  const tabs = new Set(fields.map((field) => TAB_OF_FIELD[field as keyof ProductFormValues]).filter(Boolean));
  return EDITOR_TABS.map((tab) => tab.key).filter((key) => tabs.has(key));
}
