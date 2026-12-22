import { z } from "zod";
import { MAX_AMOUNT_KOBO, formatMoney } from "@/lib/money";
import { hrefWith, readPage, readParam, type SearchParams } from "@/modules/analytics/params";
import { SORT_OPTIONS, type ProductListFilters, type SortOption } from "@/modules/catalog/types";

/**
 * The shop's filters, read from and written to the address (ARCHITECTURE §15.3).
 * Isomorphic: the page parses them on the server, the filter controls rebuild them in the browser,
 * so both always agree on what `/shop/cakes?sort=price-asc&max=30000` means.
 *
 * Prices in the address are whole naira (readable and shareable); they become kobo only when
 * handed to the catalogue query.
 */

export const SHOP_PAGE_SIZE = 12;

/** Largest naira value accepted in the price filter (the most a single line may cost). */
const MAX_NAIRA = Math.floor(MAX_AMOUNT_KOBO / 100);

export type ShopParams = {
  /** Search text, as typed. */
  q: string;
  /** Null means the default order ("featured"). */
  sort: Exclude<SortOption, "featured"> | null;
  /** Lowest starting price, whole naira. */
  min: number | null;
  /** Highest starting price, whole naira. */
  max: number | null;
  bestseller: boolean;
  isNew: boolean;
  available: boolean;
  page: number;
};

export const EMPTY_SHOP_PARAMS: ShopParams = { q: "", sort: null, min: null, max: null, bestseller: false, isNew: false, available: false, page: 1 };

const querySchema = z
  .string()
  .trim()
  .transform((value) => value.slice(0, 80));
const sortSchema = z.enum(SORT_OPTIONS.filter((option): option is Exclude<SortOption, "featured"> => option !== "featured"));
const nairaSchema = z
  .string()
  .transform((value) => value.replace(/[,\s₦]/g, ""))
  .pipe(z.string().regex(/^\d{1,9}$/))
  .transform(Number)
  .pipe(z.number().int().min(0).max(MAX_NAIRA));
const flagSchema = z.enum(["1", "true", "yes"]);
/** Older links (the homepage's "See all bestsellers") use `?tag=bestseller`. */
const tagSchema = z.enum(["bestseller", "bestsellers", "new"]);

function parsed<T>(schema: z.ZodType<T>, value: string): T | null {
  if (!value) return null;
  const result = schema.safeParse(value);
  return result.success ? result.data : null;
}

/** Parses the shop's search parameters. Anything malformed is ignored rather than trusted. */
export function readShopParams(params: SearchParams): ShopParams {
  const tag = parsed(tagSchema, readParam(params, "tag").toLowerCase());
  let min = parsed(nairaSchema, readParam(params, "min"));
  let max = parsed(nairaSchema, readParam(params, "max"));
  if (min !== null && max !== null && min > max) [min, max] = [max, min];
  if (min === 0) min = null;
  return {
    q: parsed(querySchema, readParam(params, "q")) ?? "",
    sort: parsed(sortSchema, readParam(params, "sort")),
    min,
    max,
    bestseller: parsed(flagSchema, readParam(params, "bestseller")) !== null || tag === "bestseller" || tag === "bestsellers",
    isNew: parsed(flagSchema, readParam(params, "new")) !== null || tag === "new",
    available: parsed(flagSchema, readParam(params, "available")) !== null,
    page: readPage(params),
  };
}

/** True when anything narrows or reorders the listing. Such views are not indexed. */
export function isFiltered(params: ShopParams): boolean {
  return Boolean(params.q || params.sort || params.min !== null || params.max !== null || params.bestseller || params.isNew || params.available);
}

/** The catalogue query for these parameters. */
export function toListFilters(params: ShopParams, categorySlug: string | undefined, pageSize = SHOP_PAGE_SIZE): ProductListFilters {
  return {
    categorySlug,
    query: params.q || undefined,
    sort: params.sort ?? "featured",
    minPrice: params.min !== null ? params.min * 100 : undefined,
    maxPrice: params.max !== null ? params.max * 100 : undefined,
    bestseller: params.bestseller || undefined,
    isNew: params.isNew || undefined,
    availableOnly: params.available || undefined,
    page: params.page,
    pageSize,
  };
}

/** `path` with these parameters. Defaults are left out so equivalent views share one address. */
export function shopHref(path: string, params: ShopParams): string {
  return hrefWith(path, {
    q: params.q || undefined,
    sort: params.sort ?? undefined,
    min: params.min ?? undefined,
    max: params.max ?? undefined,
    bestseller: params.bestseller ? "1" : undefined,
    new: params.isNew ? "1" : undefined,
    available: params.available ? "1" : undefined,
    page: params.page,
  });
}

/** Whole naira from the address as a price label: 30000 → "₦30,000". */
export function nairaLabel(naira: number): string {
  return formatMoney(naira * 100);
}

/** A short description of the price filter, or null when there is none. */
export function priceFilterLabel(params: Pick<ShopParams, "min" | "max">): string | null {
  if (params.min !== null && params.max !== null) return `${nairaLabel(params.min)} to ${nairaLabel(params.max)}`;
  if (params.min !== null) return `From ${nairaLabel(params.min)}`;
  if (params.max !== null) return `Up to ${nairaLabel(params.max)}`;
  return null;
}

/** The real spread of starting prices in a listing (kobo), or null when it has no priced product. */
export function priceRangeHint(range: { min: number; max: number }): string | null {
  if (range.max <= 0) return null;
  return `Starting prices run from ${formatMoney(range.min)} to ${formatMoney(range.max)}`;
}
