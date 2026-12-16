import "server-only";
import type { Document } from "mongodb";
import { AppError, errors } from "@/lib/result";
import { invalidate, tags } from "@/server/cache";
import { col, escapeRegex, toObjectId } from "@/server/db/mongo";
import type { AvailabilityMode, MediaImage, Paginated, ProductStatus } from "@/modules/catalog/types";

/**
 * Product stock for the staff inventory page (ARCHITECTURE §9.5): one row per size or pack.
 * Only products whose availability mode is "stocked" count units; every other size is listed as
 * not tracked rather than as zero.
 *
 * The low and sold-out views use the same rule as the overview's low-stock list and the daily
 * low-stock email (`listLowStock`): active sizes of stocked products that are not archived, at or
 * below the product's alert level. Low includes sold out.
 */

export const INVENTORY_VIEWS = ["all", "low", "out"] as const;
export type InventoryView = (typeof INVENTORY_VIEWS)[number];

export const INVENTORY_TRACKING = ["stocked", "untracked"] as const;
export type InventoryTracking = (typeof INVENTORY_TRACKING)[number];

export type InventoryRow = {
  productId: string;
  productName: string;
  productSlug: string;
  productStatus: ProductStatus;
  isSample: boolean;
  categoryName: string;
  image: MediaImage | null;
  mode: AvailabilityMode;
  /** The product's low-stock alert level: a size is low at or below it. */
  threshold: number;
  variantId: string;
  variantLabel: string;
  sku: string;
  /** Units on hand. Meaningful only when `mode` is "stocked". */
  stock: number;
  isActive: boolean;
};

export type InventoryFilters = { view?: InventoryView; tracking?: InventoryTracking; query?: string; page?: number; pageSize?: number };

type AggregatedRow = {
  _id: { toHexString(): string };
  name: string;
  slug: string;
  status: ProductStatus;
  isSample?: boolean;
  categoryName: string;
  image?: MediaImage | null;
  mode: AvailabilityMode;
  threshold: number;
  variant: { id: string; label: string; sku?: string; stock: number; isActive: boolean };
};

/** Products that can raise a stock alert: counted in stock and not archived. */
const ALERTABLE: Document = { status: { $ne: "archived" }, "availability.mode": "stocked" };

/** Every size of every product, filtered, sorted and paginated. Counted sizes first in the full list; lowest stock first in the low and sold-out views. */
export async function listInventoryRows(filters: InventoryFilters = {}): Promise<Paginated<InventoryRow>> {
  const view = filters.view ?? "all";
  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 25));
  const page = Math.max(1, filters.page ?? 1);

  const productMatch: Document[] = [];
  if (view !== "all") productMatch.push(ALERTABLE);
  if (filters.tracking === "stocked") productMatch.push({ "availability.mode": "stocked" });
  if (filters.tracking === "untracked") productMatch.push({ "availability.mode": { $ne: "stocked" } });

  const variantMatch: Document[] = [];
  if (view === "low") variantMatch.push({ "variant.isActive": true, $expr: { $lte: ["$variant.stock", "$threshold"] } });
  if (view === "out") variantMatch.push({ "variant.isActive": true, "variant.stock": { $lte: 0 } });

  const query = filters.query?.trim().slice(0, 80);
  if (query) {
    const pattern = { $regex: escapeRegex(query), $options: "i" };
    // Narrow by product first (cheap), then keep the sizes that match, or every size of a product whose name matches.
    productMatch.push({ $or: [{ name: pattern }, { categoryName: pattern }, { "variants.label": pattern }, { "variants.sku": pattern }] });
    variantMatch.push({ $or: [{ name: pattern }, { categoryName: pattern }, { "variant.label": pattern }, { "variant.sku": pattern }] });
  }

  // The full list puts sizes that count stock first: they are the ones staff come here to change.
  const sort: Document = view === "all" ? { untracked: 1, name: 1, _id: 1, variantIndex: 1 } : { "variant.stock": 1, name: 1, _id: 1, variantIndex: 1 };

  const pipeline: Document[] = [
    ...(productMatch.length ? [{ $match: { $and: productMatch } }] : []),
    {
      $project: {
        name: 1,
        slug: 1,
        status: 1,
        isSample: 1,
        categoryName: 1,
        image: { $arrayElemAt: ["$images", 0] },
        mode: "$availability.mode",
        threshold: "$availability.lowStockThreshold",
        variant: "$variants",
        untracked: { $cond: [{ $eq: ["$availability.mode", "stocked"] }, 0, 1] },
      },
    },
    { $unwind: { path: "$variant", includeArrayIndex: "variantIndex" } },
    ...(variantMatch.length ? [{ $match: { $and: variantMatch } }] : []),
    { $sort: sort },
    { $facet: { items: [{ $skip: (page - 1) * pageSize }, { $limit: pageSize }], total: [{ $count: "count" }] } },
  ];

  const [result] = await (await col("products")).aggregate<{ items: AggregatedRow[]; total: { count: number }[] }>(pipeline).toArray();
  const total = result?.total[0]?.count ?? 0;
  return {
    items: (result?.items ?? []).map((row) => ({
      productId: row._id.toHexString(),
      productName: row.name,
      productSlug: row.slug,
      productStatus: row.status,
      isSample: row.isSample ?? false,
      categoryName: row.categoryName,
      image: row.image ?? null,
      mode: row.mode,
      threshold: row.threshold,
      variantId: row.variant.id,
      variantLabel: row.variant.label,
      sku: row.variant.sku ?? "",
      stock: row.variant.stock,
      isActive: row.variant.isActive,
    })),
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}

/** How many sizes are low (sold out included) and how many are sold out, by the rule above. */
export async function countStockAlerts(): Promise<{ low: number; out: number }> {
  const [row] = await (await col("products"))
    .aggregate<{ low: number; out: number }>([
      { $match: ALERTABLE },
      { $unwind: "$variants" },
      { $match: { "variants.isActive": true } },
      {
        $group: {
          _id: null,
          low: { $sum: { $cond: [{ $lte: ["$variants.stock", "$availability.lowStockThreshold"] }, 1, 0] } },
          out: { $sum: { $cond: [{ $lte: ["$variants.stock", 0] }, 1, 0] } },
        },
      },
    ])
    .toArray();
  return { low: row?.low ?? 0, out: row?.out ?? 0 };
}

/**
 * Sets the units on hand for one size of a stocked product, but only if the count is still the
 * one staff saw (`expected`). A checkout may have taken stock in the meantime; overwriting it
 * silently would put sold units back on sale.
 */
export async function setStockIfUnchanged(productId: string, variantId: string, expected: number, stock: number): Promise<{ productName: string; variantLabel: string }> {
  const objectId = toObjectId(productId);
  if (!objectId) throw errors.notFound("That product");
  if (!Number.isInteger(stock) || stock < 0 || stock > 1_000_000) throw errors.invalid("Enter a whole number of units.", { stock: ["Enter a whole number from 0 to 1,000,000."] });
  const collection = await col("products");
  const before = await collection.findOneAndUpdate(
    { _id: objectId, "availability.mode": "stocked", variants: { $elemMatch: { id: variantId, stock: expected } } },
    { $set: { "variants.$.stock": stock, updatedAt: new Date() } },
    { projection: { slug: 1, name: 1, variants: 1 } },
  );
  if (before) {
    invalidate(tags.products, tags.product(before.slug));
    return { productName: before.name, variantLabel: before.variants.find((variant) => variant.id === variantId)?.label ?? "" };
  }

  // Nothing matched: say why.
  const current = await collection.findOne({ _id: objectId }, { projection: { availability: 1, variants: 1 } });
  const variant = current?.variants.find((entry) => entry.id === variantId);
  if (!current || !variant) throw errors.notFound("That size or pack");
  if (current.availability.mode !== "stocked") throw errors.conflict("This product does not count stock. Set it to stocked in the product editor first.");
  throw new AppError("stock_changed", `The count changed to ${variant.stock} since this page loaded, probably because of an order. Check the number and save again.`, {
    status: 409,
    details: { stock: variant.stock },
  });
}
