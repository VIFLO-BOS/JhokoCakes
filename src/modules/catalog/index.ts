import "server-only";
import type { Filter, Sort } from "mongodb";
import { dateKeyAt } from "@/lib/dates";
import { AppError, errors } from "@/lib/result";
import { slugify } from "@/lib/utils";
import { cached, invalidate, tags } from "@/server/cache";
import { fromDoc, type CollectionMap } from "@/server/db/collections";
import { col, escapeRegex, newId, toObjectId } from "@/server/db/mongo";
import {
  categoryInputSchema,
  optionTemplateGroupSchema,
  productInputSchema,
  type Category,
  type CategoryInput,
  type OptionGroup,
  type OptionTemplate,
  type Paginated,
  type Product,
  type ProductCardData,
  type ProductInput,
  type ProductListFilters,
  type ProductStatus,
  type SortOption,
} from "@/modules/catalog/types";

export * from "@/modules/catalog/types";

type ProductDoc = CollectionMap["products"];
type CategoryDoc = CollectionMap["categories"];

const DEFAULT_PAGE_SIZE = 12;
const MAX_PAGE_SIZE = 48;

// ─────────────────────────────── Derived values ───────────────────────────────

/** True when the product is outside its seasonal window on the given business date. */
function outOfSeason(product: Pick<Product, "availability">, today: string): boolean {
  const { availableFrom, availableUntil } = product.availability;
  if (availableFrom && today < availableFrom) return true;
  if (availableUntil && today > availableUntil) return true;
  return false;
}

export function isSoldOut(product: Pick<Product, "availability" | "variants">): boolean {
  if (product.availability.mode !== "stocked") return false;
  return !product.variants.some((variant) => variant.isActive && variant.stock > 0);
}

/** Can this product be bought right now at all (before looking at a particular variant or quantity)? */
export function isPurchasable(product: Pick<Product, "status" | "availability" | "variants" | "quoteOnly">, today = dateKeyAt(new Date())): boolean {
  if (product.status !== "published" || product.quoteOnly) return false;
  if (product.availability.mode === "unavailable") return false;
  if (outOfSeason(product, today)) return false;
  if (isSoldOut(product)) return false;
  return product.variants.some((variant) => variant.isActive);
}

/** Option groups that apply to a variant. */
export function groupsForVariant(product: Pick<Product, "optionGroups">, variantId: string): OptionGroup[] {
  return product.optionGroups.filter((group) => group.appliesToVariantIds.length === 0 || group.appliesToVariantIds.includes(variantId));
}

export function defaultVariant(product: Pick<Product, "variants">) {
  const active = product.variants.filter((variant) => variant.isActive);
  return active.find((variant) => variant.isDefault) ?? active[0] ?? null;
}

export function toCard(product: Product, today = dateKeyAt(new Date())): ProductCardData {
  const active = product.variants.filter((variant) => variant.isActive);
  const fallback = defaultVariant(product);
  const hasRequiredChoice = fallback ? groupsForVariant(product, fallback.id).some((group) => group.required) : true;
  const soldOut = isSoldOut(product);
  const unavailable = product.availability.mode === "unavailable" || outOfSeason(product, today);
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    tagline: product.tagline,
    shortDescription: product.shortDescription,
    type: product.type,
    categorySlug: product.categorySlug,
    categoryName: product.categoryName,
    images: product.images.slice(0, 4),
    minPrice: product.minPrice,
    maxPrice: product.maxPrice,
    badges: product.badges,
    availabilityMode: unavailable ? "unavailable" : product.availability.mode,
    soldOut,
    quickAdd: !product.quoteOnly && !soldOut && !unavailable && active.length === 1 && !hasRequiredChoice,
    defaultVariantId: fallback?.id ?? null,
    quoteOnly: product.quoteOnly,
    rating: product.rating,
  };
}

function priceBounds(variants: Product["variants"]): { minPrice: number; maxPrice: number } {
  const prices = variants.filter((variant) => variant.isActive).map((variant) => variant.price);
  const source = prices.length ? prices : variants.map((variant) => variant.price);
  return { minPrice: Math.min(...source), maxPrice: Math.max(...source) };
}

// ─────────────────────────────── Categories ───────────────────────────────

async function readCategories(): Promise<Category[]> {
  const collection = await col("categories");
  const docs = await collection.find({}).sort({ position: 1, name: 1 }).toArray();
  return docs.map((doc) => fromDoc(doc) as Category);
}

const readCategoriesCached = cached(readCategories, ["categories:all"], { tags: [tags.categories] });

/** All categories in display order. `activeOnly` hides ones staff have switched off. */
export async function listCategories(options: { activeOnly?: boolean } = {}): Promise<Category[]> {
  const all = await readCategoriesCached();
  return options.activeOnly ? all.filter((category) => category.isActive) : all;
}

export async function getCategoryBySlug(slug: string): Promise<Category | null> {
  const all = await readCategoriesCached();
  return all.find((category) => category.slug === slug && category.isActive) ?? null;
}

export async function getCategoryById(id: string): Promise<Category | null> {
  const objectId = toObjectId(id);
  if (!objectId) return null;
  const doc = await (await col("categories")).findOne({ _id: objectId });
  return doc ? (fromDoc(doc) as Category) : null;
}

async function uniqueSlug(collectionName: "categories" | "products", desired: string, excludeId?: string): Promise<string> {
  const base = slugify(desired) || "item";
  const collection = await col(collectionName);
  const excluded = excludeId ? toObjectId(excludeId) : null;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const candidate = attempt === 0 ? base : `${base}-${attempt + 1}`;
    const clash = await collection.findOne({ slug: candidate, ...(excluded ? { _id: { $ne: excluded } } : {}) }, { projection: { _id: 1 } });
    if (!clash) return candidate;
  }
  throw errors.conflict("Could not find a free web address for that name. Please choose a different one.");
}

export async function createCategory(input: CategoryInput): Promise<Category> {
  const data = categoryInputSchema.parse(input);
  const collection = await col("categories");
  const slug = await uniqueSlug("categories", data.slug || data.name);
  const last = await collection.find({}).sort({ position: -1 }).limit(1).next();
  const now = new Date();
  const doc: CategoryDoc = { _id: newId(), ...data, slug, position: (last?.position ?? -1) + 1, createdAt: now, updatedAt: now };
  await collection.insertOne(doc);
  invalidate(tags.categories, tags.products);
  return fromDoc(doc) as Category;
}

export async function updateCategory(id: string, input: CategoryInput): Promise<Category> {
  const data = categoryInputSchema.parse(input);
  const objectId = toObjectId(id);
  if (!objectId) throw errors.notFound("That category");
  const collection = await col("categories");
  const existing = await collection.findOne({ _id: objectId });
  if (!existing) throw errors.notFound("That category");
  const slug = await uniqueSlug("categories", data.slug || data.name, id);
  await collection.updateOne({ _id: objectId }, { $set: { ...data, slug, updatedAt: new Date() } });
  // Products carry the category's slug and name so listings need no join; keep them in step.
  if (existing.slug !== slug || existing.name !== data.name) {
    await (await col("products")).updateMany({ categoryId: id }, { $set: { categorySlug: slug, categoryName: data.name, updatedAt: new Date() } });
  }
  invalidate(tags.categories, tags.products);
  return (await getCategoryById(id)) as Category;
}

export async function deleteCategory(id: string): Promise<void> {
  const objectId = toObjectId(id);
  if (!objectId) throw errors.notFound("That category");
  const inUse = await (await col("products")).countDocuments({ categoryId: id });
  if (inUse > 0) {
    throw errors.conflict(`This category still has ${inUse} product${inUse === 1 ? "" : "s"}. Move or delete them first.`);
  }
  await (await col("categories")).deleteOne({ _id: objectId });
  invalidate(tags.categories);
}

/** Saves a new display order. `orderedIds` must list every category id once. */
export async function reorderCategories(orderedIds: string[]): Promise<void> {
  const collection = await col("categories");
  const operations = orderedIds
    .map((id, position) => ({ id: toObjectId(id), position }))
    .filter((entry): entry is { id: NonNullable<ReturnType<typeof toObjectId>>; position: number } => entry.id !== null)
    .map((entry) => ({ updateOne: { filter: { _id: entry.id }, update: { $set: { position: entry.position, updatedAt: new Date() } } } }));
  if (operations.length) await collection.bulkWrite(operations);
  invalidate(tags.categories);
}

export async function countProductsByCategory(): Promise<Record<string, number>> {
  const rows = await (await col("products")).aggregate<{ _id: string; count: number }>([{ $match: { status: { $ne: "archived" } } }, { $group: { _id: "$categoryId", count: { $sum: 1 } } }]).toArray();
  return Object.fromEntries(rows.map((row) => [row._id, row.count]));
}

// ─────────────────────────────── Product reads ───────────────────────────────

const CARD_PROJECTION = {
  slug: 1,
  name: 1,
  tagline: 1,
  shortDescription: 1,
  type: 1,
  categorySlug: 1,
  categoryName: 1,
  images: 1,
  minPrice: 1,
  maxPrice: 1,
  badges: 1,
  availability: 1,
  variants: 1,
  optionGroups: 1,
  quoteOnly: 1,
  rating: 1,
  status: 1,
} as const;

function sortFor(option: SortOption | undefined): Sort {
  switch (option) {
    case "newest":
      return { publishedAt: -1, _id: -1 };
    case "price-asc":
      return { minPrice: 1, _id: 1 };
    case "price-desc":
      return { minPrice: -1, _id: 1 };
    case "popular":
      return { salesCount: -1, _id: 1 };
    case "rating":
      return { "rating.average": -1, "rating.count": -1, _id: 1 };
    case "featured":
    default:
      return { "badges.featured": -1, "badges.bestseller": -1, position: 1, publishedAt: -1, _id: 1 };
  }
}

/**
 * Where every storefront listing starts: published products outside the categories staff have
 * switched off. Such a product keeps its own page and stays in carts, but it is not listed,
 * searched, suggested or put in the sitemap. Category changes invalidate the product caches too.
 */
async function listedFilter(): Promise<Filter<ProductDoc>> {
  const hidden = (await readCategoriesCached()).filter((category) => !category.isActive).map((category) => category.id);
  return hidden.length ? { status: "published", categoryId: { $nin: hidden } } : { status: "published" };
}

function filterFor(filters: ProductListFilters, today: string, listed: Filter<ProductDoc>): Filter<ProductDoc> {
  const and: Filter<ProductDoc>[] = [listed];
  if (filters.categorySlug) and.push({ categorySlug: filters.categorySlug });
  if (filters.type) and.push({ type: filters.type });
  if (filters.bestseller) and.push({ "badges.bestseller": true });
  if (filters.isNew) and.push({ "badges.isNew": true });
  if (filters.featured) and.push({ "badges.featured": true });
  if (typeof filters.minPrice === "number") and.push({ minPrice: { $gte: filters.minPrice } });
  if (typeof filters.maxPrice === "number") and.push({ minPrice: { $lte: filters.maxPrice } });
  if (filters.availableOnly) {
    and.push({
      $or: [{ "availability.mode": "made_to_order" }, { "availability.mode": "stocked", variants: { $elemMatch: { isActive: true, stock: { $gt: 0 } } } }],
    } as Filter<ProductDoc>);
    and.push({ $or: [{ "availability.availableFrom": null }, { "availability.availableFrom": { $lte: today } }] } as Filter<ProductDoc>);
    and.push({ $or: [{ "availability.availableUntil": null }, { "availability.availableUntil": { $gte: today } }] } as Filter<ProductDoc>);
  }
  const terms = (filters.query ?? "")
    .trim()
    .slice(0, 80)
    .split(/\s+/)
    .filter((term) => term.length >= 2)
    .slice(0, 6);
  for (const term of terms) {
    const pattern = { $regex: escapeRegex(term), $options: "i" };
    and.push({ $or: [{ name: pattern }, { tagline: pattern }, { categoryName: pattern }, { tags: pattern }, { shortDescription: pattern }] } as Filter<ProductDoc>);
  }
  return and.length === 1 ? (and[0] as Filter<ProductDoc>) : ({ $and: and } as Filter<ProductDoc>);
}

async function readProductCards(filters: ProductListFilters): Promise<Paginated<ProductCardData>> {
  const today = dateKeyAt(new Date());
  const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, filters.pageSize ?? DEFAULT_PAGE_SIZE));
  const page = Math.max(1, filters.page ?? 1);
  const collection = await col("products");
  const filter = filterFor(filters, today, await listedFilter());
  const [docs, total] = await Promise.all([
    collection
      .find(filter, { projection: CARD_PROJECTION })
      .sort(sortFor(filters.sort))
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .toArray(),
    collection.countDocuments(filter),
  ]);
  return {
    items: docs.map((doc) => toCard(fromDoc(doc) as Product, today)),
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}

const readProductCardsCached = cached(readProductCards, ["products:cards"], { tags: [tags.products], revalidate: 300 });

/** Listed products as card data, filtered, sorted and paginated. Cached; invalidated on any product or category write. */
export function listProductCards(filters: ProductListFilters = {}): Promise<Paginated<ProductCardData>> {
  // Normalise so equivalent requests share a cache entry.
  const normalised: ProductListFilters = {
    categorySlug: filters.categorySlug || undefined,
    type: filters.type,
    query: filters.query?.trim().toLowerCase() || undefined,
    minPrice: filters.minPrice,
    maxPrice: filters.maxPrice,
    bestseller: filters.bestseller || undefined,
    isNew: filters.isNew || undefined,
    featured: filters.featured || undefined,
    availableOnly: filters.availableOnly || undefined,
    sort: filters.sort ?? "featured",
    page: filters.page ?? 1,
    pageSize: filters.pageSize ?? DEFAULT_PAGE_SIZE,
  };
  return readProductCardsCached(normalised);
}

async function readCardsByIds(ids: string[]): Promise<ProductCardData[]> {
  const objectIds = ids.map(toObjectId).filter((id): id is NonNullable<typeof id> => id !== null);
  if (!objectIds.length) return [];
  const docs = await (await col("products")).find({ ...(await listedFilter()), _id: { $in: objectIds } }, { projection: CARD_PROJECTION }).toArray();
  const byId = new Map(docs.map((doc) => [doc._id.toHexString(), toCard(fromDoc(doc) as Product)]));
  // Keep the order the caller asked for.
  return ids.map((id) => byId.get(id)).filter((card): card is ProductCardData => Boolean(card));
}

const readCardsByIdsCached = cached(readCardsByIds, ["products:cards-by-ids"], { tags: [tags.products], revalidate: 300 });

export function listProductCardsByIds(ids: string[]): Promise<ProductCardData[]> {
  return readCardsByIdsCached(ids);
}

async function readProductBySlug(slug: string): Promise<{ product: Product; redirectedFrom: string | null } | null> {
  const collection = await col("products");
  const direct = await collection.findOne({ slug, status: "published" });
  if (direct) return { product: fromDoc(direct) as Product, redirectedFrom: null };
  const moved = await collection.findOne({ previousSlugs: slug, status: "published" });
  if (moved) return { product: fromDoc(moved) as Product, redirectedFrom: slug };
  return null;
}

const readProductBySlugCached = cached(readProductBySlug, ["products:by-slug"], {
  tags: (slug: string) => [tags.products, tags.product(slug)],
  revalidate: 300,
});

/**
 * A published product by its web address. When the slug is an old one,
 * `redirectedFrom` is set and the caller should redirect permanently to `product.slug`.
 */
export function getProductBySlug(slug: string): Promise<{ product: Product; redirectedFrom: string | null } | null> {
  return readProductBySlugCached(slug);
}

/** Live read by id, any status. Used by pricing, the cart and checkout: never cached. */
export async function getProductById(id: string): Promise<Product | null> {
  const objectId = toObjectId(id);
  if (!objectId) return null;
  const doc = await (await col("products")).findOne({ _id: objectId });
  return doc ? (fromDoc(doc) as Product) : null;
}

/** Live read of several products, any status, keyed by id. */
export async function getProductsByIds(ids: string[]): Promise<Map<string, Product>> {
  const objectIds = [...new Set(ids)].map(toObjectId).filter((id): id is NonNullable<typeof id> => id !== null);
  if (!objectIds.length) return new Map();
  const docs = await (await col("products")).find({ _id: { $in: objectIds } }).toArray();
  return new Map(docs.map((doc) => [doc._id.toHexString(), fromDoc(doc) as Product]));
}

/** Live stock per variant for one product: { variantId: unitsLeft }. Null when stock is not tracked. */
export async function getLiveStock(productId: string): Promise<Record<string, number> | null> {
  const objectId = toObjectId(productId);
  if (!objectId) return null;
  const doc = await (await col("products")).findOne({ _id: objectId }, { projection: { variants: 1, "availability.mode": 1 } });
  if (!doc || doc.availability.mode !== "stocked") return null;
  return Object.fromEntries(doc.variants.map((variant) => [variant.id, variant.isActive ? variant.stock : 0]));
}

async function readRelated(productId: string, limit: number): Promise<ProductCardData[]> {
  const product = await getProductById(productId);
  if (!product) return [];
  const picked = await readCardsByIds(product.relatedProductIds.slice(0, limit));
  if (picked.length >= limit) return picked.slice(0, limit);
  const exclude = [productId, ...picked.map((card) => card.id)].map(toObjectId).filter((id): id is NonNullable<typeof id> => id !== null);
  const fill = await (await col("products"))
    .find({ $and: [await listedFilter(), { categoryId: product.categoryId, _id: { $nin: exclude } }] }, { projection: CARD_PROJECTION })
    .sort({ "badges.bestseller": -1, salesCount: -1 })
    .limit(limit - picked.length)
    .toArray();
  return [...picked, ...fill.map((doc) => toCard(fromDoc(doc) as Product))];
}

const readRelatedCached = cached(readRelated, ["products:related"], { tags: [tags.products], revalidate: 600 });

/** Staff-picked related products, topped up from the same category. */
export function getRelatedProducts(productId: string, limit = 4): Promise<ProductCardData[]> {
  return readRelatedCached(productId, limit);
}

export async function getBoughtTogether(product: Pick<Product, "boughtTogetherIds">): Promise<ProductCardData[]> {
  return product.boughtTogetherIds.length ? listProductCardsByIds(product.boughtTogetherIds) : [];
}

async function readPriceRange(categorySlug: string | null): Promise<{ min: number; max: number }> {
  const match: Filter<ProductDoc> = { ...(await listedFilter()), ...(categorySlug ? { categorySlug } : {}) };
  const [row] = await (await col("products")).aggregate<{ min: number; max: number }>([{ $match: match }, { $group: { _id: null, min: { $min: "$minPrice" }, max: { $max: "$minPrice" } } }]).toArray();
  return { min: row?.min ?? 0, max: row?.max ?? 0 };
}

const readPriceRangeCached = cached(readPriceRange, ["products:price-range"], { tags: [tags.products] });

/** Lowest and highest starting price among listed products, for the price filter. */
export function getPriceRange(categorySlug?: string): Promise<{ min: number; max: number }> {
  return readPriceRangeCached(categorySlug ?? null);
}

export type MenuFacts = { productCount: number; shortestLeadTimeHours: number | null };

async function readMenuFacts(): Promise<MenuFacts> {
  const [row] = await (await col("products")).aggregate<{ count: number; lead: number | null }>([{ $match: await listedFilter() }, { $group: { _id: null, count: { $sum: 1 }, lead: { $min: "$availability.leadTimeHours" } } }]).toArray();
  return { productCount: row?.count ?? 0, shortestLeadTimeHours: typeof row?.lead === "number" ? row.lead : null };
}

const readMenuFactsCached = cached(readMenuFacts, ["products:menu-facts"], { tags: [tags.products] });

/** How many products are listed, and the least notice any of them needs (null with no products). For the figures on the home page. */
export function getMenuFacts(): Promise<MenuFacts> {
  return readMenuFactsCached();
}

/** Every listed product's slug and last change, for the sitemap. */
export async function listProductSlugs(): Promise<{ slug: string; updatedAt: Date }[]> {
  const docs = await (await col("products")).find(await listedFilter(), { projection: { slug: 1, updatedAt: 1 } }).toArray();
  return docs.map((doc) => ({ slug: doc.slug, updatedAt: doc.updatedAt }));
}

// ─────────────────────────────── Product reads for staff ───────────────────────────────

export type AdminProductFilters = { query?: string; status?: ProductStatus | "all"; categoryId?: string; stock?: "low" | "out"; page?: number; pageSize?: number };

export type AdminProductRow = Pick<
  Product,
  "id" | "slug" | "name" | "type" | "status" | "categoryName" | "minPrice" | "maxPrice" | "badges" | "availability" | "variants" | "isSample" | "updatedAt" | "salesCount"
> & { image: Product["images"][number] | null };

export async function adminListProducts(filters: AdminProductFilters = {}): Promise<Paginated<AdminProductRow>> {
  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 20));
  const page = Math.max(1, filters.page ?? 1);
  const and: Filter<ProductDoc>[] = [];
  if (filters.status && filters.status !== "all") and.push({ status: filters.status });
  if (filters.categoryId) and.push({ categoryId: filters.categoryId });
  if (filters.stock === "out") and.push({ "availability.mode": "stocked", variants: { $not: { $elemMatch: { isActive: true, stock: { $gt: 0 } } } } } as Filter<ProductDoc>);
  if (filters.stock === "low") and.push({ "availability.mode": "stocked", $expr: { $gt: [{ $size: { $filter: { input: "$variants", as: "v", cond: { $and: ["$$v.isActive", { $lte: ["$$v.stock", "$availability.lowStockThreshold"] }] } } } }, 0] } } as Filter<ProductDoc>);
  const query = filters.query?.trim();
  if (query) {
    const pattern = { $regex: escapeRegex(query.slice(0, 80)), $options: "i" };
    and.push({ $or: [{ name: pattern }, { slug: pattern }, { "variants.sku": pattern }, { tags: pattern }] } as Filter<ProductDoc>);
  }
  const filter = (and.length ? { $and: and } : {}) as Filter<ProductDoc>;
  const collection = await col("products");
  const [docs, total] = await Promise.all([
    collection
      .find(filter)
      .sort({ updatedAt: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .toArray(),
    collection.countDocuments(filter),
  ]);
  return {
    items: docs.map((doc) => {
      const product = fromDoc(doc) as Product;
      return {
        id: product.id,
        slug: product.slug,
        name: product.name,
        type: product.type,
        status: product.status,
        categoryName: product.categoryName,
        minPrice: product.minPrice,
        maxPrice: product.maxPrice,
        badges: product.badges,
        availability: product.availability,
        variants: product.variants,
        isSample: product.isSample,
        updatedAt: product.updatedAt,
        salesCount: product.salesCount,
        image: product.images[0] ?? null,
      };
    }),
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export type LowStockRow = { productId: string; productName: string; variantId: string; variantLabel: string; stock: number; threshold: number };

/** Stocked variants at or below their product's low-stock threshold, lowest first. */
export async function listLowStock(limit = 20): Promise<LowStockRow[]> {
  const docs = await (await col("products"))
    .find({ status: { $ne: "archived" }, "availability.mode": "stocked" }, { projection: { name: 1, variants: 1, "availability.lowStockThreshold": 1 } })
    .toArray();
  const rows: LowStockRow[] = [];
  for (const doc of docs) {
    for (const variant of doc.variants) {
      if (variant.isActive && variant.stock <= doc.availability.lowStockThreshold) {
        rows.push({ productId: doc._id.toHexString(), productName: doc.name, variantId: variant.id, variantLabel: variant.label, stock: variant.stock, threshold: doc.availability.lowStockThreshold });
      }
    }
  }
  return rows.sort((a, b) => a.stock - b.stock).slice(0, limit);
}

/** Minimal list for pickers (related products, homepage sections). */
export async function listProductOptions(): Promise<{ id: string; name: string; status: ProductStatus; categoryName: string }[]> {
  const docs = await (await col("products")).find({ status: { $ne: "archived" } }, { projection: { name: 1, status: 1, categoryName: 1 } }).sort({ name: 1 }).toArray();
  return docs.map((doc) => ({ id: doc._id.toHexString(), name: doc.name, status: doc.status, categoryName: doc.categoryName }));
}

// ─────────────────────────────── Product writes ───────────────────────────────

async function resolveCategory(categoryId: string): Promise<Category> {
  const category = await getCategoryById(categoryId);
  if (!category) throw errors.invalid("Choose a category.", { categoryId: ["That category no longer exists."] });
  return category;
}

/** Ensures exactly one active default variant. */
function normaliseVariants(variants: ProductInput["variants"]): ProductInput["variants"] {
  const firstActive = variants.find((variant) => variant.isActive);
  const chosen = variants.find((variant) => variant.isActive && variant.isDefault) ?? firstActive;
  return variants.map((variant) => ({ ...variant, isDefault: variant.id === chosen?.id }));
}

function invalidateProduct(...slugs: (string | undefined)[]) {
  invalidate(tags.products, ...slugs.filter((slug): slug is string => Boolean(slug)).map(tags.product));
}

export async function createProduct(input: ProductInput, options: { isSample?: boolean; status?: ProductStatus } = {}): Promise<Product> {
  const data = productInputSchema.parse(input);
  const category = await resolveCategory(data.categoryId);
  const slug = await uniqueSlug("products", data.slug || data.name);
  const variants = normaliseVariants(data.variants);
  const now = new Date();
  const status = options.status ?? "draft";
  const doc: ProductDoc = {
    _id: newId(),
    ...data,
    variants,
    slug,
    previousSlugs: [],
    categorySlug: category.slug,
    categoryName: category.name,
    status,
    ...priceBounds(variants),
    rating: { average: 0, count: 0 },
    salesCount: 0,
    position: 0,
    isSample: options.isSample ?? false,
    version: 1,
    publishedAt: status === "published" ? now : null,
    createdAt: now,
    updatedAt: now,
  };
  await (await col("products")).insertOne(doc);
  invalidateProduct(slug);
  return fromDoc(doc) as Product;
}

/**
 * Saves the product editor. `expectedVersion` is the version the editor loaded; if someone else
 * saved in the meantime the update is refused so their work is not silently overwritten.
 */
export async function updateProduct(id: string, input: ProductInput, expectedVersion?: number): Promise<Product> {
  const data = productInputSchema.parse(input);
  const objectId = toObjectId(id);
  if (!objectId) throw errors.notFound("That product");
  const collection = await col("products");
  const existing = await collection.findOne({ _id: objectId });
  if (!existing) throw errors.notFound("That product");
  if (expectedVersion !== undefined && existing.version !== expectedVersion) {
    throw errors.conflict("This product was changed by someone else while you were editing. Reload the page to see the latest version.");
  }
  const category = await resolveCategory(data.categoryId);
  const slug = await uniqueSlug("products", data.slug || data.name, id);
  const variants = normaliseVariants(data.variants);
  const previousSlugs = existing.slug !== slug ? [...new Set([...(existing.previousSlugs ?? []), existing.slug])].filter((old) => old !== slug).slice(-10) : (existing.previousSlugs ?? []);

  const result = await collection.updateOne(
    { _id: objectId, version: existing.version },
    {
      $set: {
        ...data,
        variants,
        slug,
        previousSlugs,
        categorySlug: category.slug,
        categoryName: category.name,
        ...priceBounds(variants),
        updatedAt: new Date(),
      },
      $inc: { version: 1 },
    },
  );
  if (result.matchedCount === 0) {
    throw errors.conflict("This product was changed by someone else while you were saving. Reload the page and try again.");
  }
  invalidateProduct(slug, existing.slug);
  return (await getProductById(id)) as Product;
}

export async function setProductStatus(id: string, status: ProductStatus): Promise<Product> {
  const objectId = toObjectId(id);
  if (!objectId) throw errors.notFound("That product");
  const collection = await col("products");
  const existing = await collection.findOne({ _id: objectId });
  if (!existing) throw errors.notFound("That product");
  if (status === "published") {
    if (existing.images.length === 0) throw new AppError("validation", "Add at least one photo before publishing.");
    if (!existing.variants.some((variant) => variant.isActive)) throw new AppError("validation", "Add at least one active size or pack before publishing.");
  }
  await collection.updateOne(
    { _id: objectId },
    { $set: { status, updatedAt: new Date(), ...(status === "published" && !existing.publishedAt ? { publishedAt: new Date() } : {}) }, $inc: { version: 1 } },
  );
  invalidateProduct(existing.slug);
  return (await getProductById(id)) as Product;
}

export async function setProductBadges(id: string, badges: Partial<Product["badges"]>): Promise<void> {
  const objectId = toObjectId(id);
  if (!objectId) throw errors.notFound("That product");
  const set: Record<string, boolean | Date> = { updatedAt: new Date() };
  for (const [key, value] of Object.entries(badges)) if (typeof value === "boolean") set[`badges.${key}`] = value;
  const result = await (await col("products")).findOneAndUpdate({ _id: objectId }, { $set: set, $inc: { version: 1 } }, { projection: { slug: 1 } });
  if (!result) throw errors.notFound("That product");
  invalidateProduct(result.slug);
}

/** Sets the units on hand for one variant of a stocked product. */
export async function setVariantStock(productId: string, variantId: string, stock: number): Promise<void> {
  const objectId = toObjectId(productId);
  if (!objectId || !Number.isInteger(stock) || stock < 0 || stock > 1_000_000) throw errors.invalid("Enter a whole number of units.");
  const result = await (await col("products")).findOneAndUpdate(
    { _id: objectId, "variants.id": variantId },
    { $set: { "variants.$.stock": stock, updatedAt: new Date() } },
    { projection: { slug: 1 } },
  );
  if (!result) throw errors.notFound("That size or pack");
  invalidateProduct(result.slug);
}

export async function duplicateProduct(id: string): Promise<Product> {
  const source = await getProductById(id);
  if (!source) throw errors.notFound("That product");
  const { id: _id, slug: _slug, previousSlugs: _previous, status: _status, rating: _rating, salesCount: _sales, version: _version, publishedAt: _published, createdAt: _created, updatedAt: _updated, categorySlug: _categorySlug, categoryName: _categoryName, minPrice: _min, maxPrice: _max, position: _position, isSample: _isSample, ...rest } = source;
  return createProduct({ ...rest, name: `${source.name} (copy)`, slug: "" });
}

/** Permanently removes a product. Past orders are unaffected: they carry their own snapshots. */
export async function deleteProduct(id: string): Promise<void> {
  const objectId = toObjectId(id);
  if (!objectId) throw errors.notFound("That product");
  const collection = await col("products");
  const existing = await collection.findOne({ _id: objectId }, { projection: { slug: 1, status: 1 } });
  if (!existing) throw errors.notFound("That product");
  if (existing.status === "published") throw errors.conflict("Archive the product before deleting it.");
  await collection.deleteOne({ _id: objectId });
  invalidateProduct(existing.slug);
}

// ─────────────────────────────── Option templates ───────────────────────────────

export async function listOptionTemplates(): Promise<OptionTemplate[]> {
  const docs = await (await col("optionTemplates")).find({}).sort({ name: 1 }).toArray();
  return docs.map((doc) => fromDoc(doc) as OptionTemplate);
}

export async function saveOptionTemplate(id: string | null, name: string, input: OptionGroup): Promise<OptionTemplate> {
  const group = optionTemplateGroupSchema.parse(input);
  const collection = await col("optionTemplates");
  const now = new Date();
  if (id) {
    const objectId = toObjectId(id);
    if (!objectId) throw errors.notFound("That template");
    const result = await collection.findOneAndUpdate({ _id: objectId }, { $set: { name, group, updatedAt: now } }, { returnDocument: "after" });
    if (!result) throw errors.notFound("That template");
    return fromDoc(result) as OptionTemplate;
  }
  const doc = { _id: newId(), name, group, createdAt: now, updatedAt: now };
  await collection.insertOne(doc);
  return fromDoc(doc) as OptionTemplate;
}

export async function deleteOptionTemplate(id: string): Promise<void> {
  const objectId = toObjectId(id);
  if (!objectId) throw errors.notFound("That template");
  await (await col("optionTemplates")).deleteOne({ _id: objectId });
}

// ─────────────────────────────── Derived counters ───────────────────────────────

/** Adds to a product's sales count after a paid order. Idempotence is the caller's job (outbox). */
export async function recordSales(lines: { productId: string; quantity: number }[]): Promise<void> {
  const operations = lines
    .map((line) => ({ id: toObjectId(line.productId), quantity: line.quantity }))
    .filter((line): line is { id: NonNullable<ReturnType<typeof toObjectId>>; quantity: number } => line.id !== null && line.quantity > 0)
    .map((line) => ({ updateOne: { filter: { _id: line.id }, update: { $inc: { salesCount: line.quantity } } } }));
  if (operations.length) await (await col("products")).bulkWrite(operations, { ordered: false });
}

/** Stores a product's rating summary, recomputed from approved reviews. */
export async function setProductRating(productId: string, rating: { average: number; count: number }): Promise<void> {
  const objectId = toObjectId(productId);
  if (!objectId) return;
  const result = await (await col("products")).findOneAndUpdate({ _id: objectId }, { $set: { rating } }, { projection: { slug: 1 } });
  if (result) invalidateProduct(result.slug);
}
