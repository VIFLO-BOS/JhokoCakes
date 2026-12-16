import "server-only";
import { col } from "@/server/db/mongo";
import type { ProductStatus } from "@/modules/catalog/types";

/** Read-only figures for the staff categories page. */

export type CategoryProductCounts = Record<ProductStatus, number> & { total: number };

/**
 * Products in each category, split by status. Archived products are included because a category
 * cannot be deleted while any product, archived or not, still belongs to it.
 */
export async function countCategoryProducts(): Promise<Record<string, CategoryProductCounts>> {
  const rows = await (await col("products"))
    .aggregate<{ _id: { categoryId: string; status: ProductStatus }; count: number }>([{ $group: { _id: { categoryId: "$categoryId", status: "$status" }, count: { $sum: 1 } } }])
    .toArray();
  const counts: Record<string, CategoryProductCounts> = {};
  for (const row of rows) {
    const entry = (counts[row._id.categoryId] ??= { draft: 0, published: 0, archived: 0, total: 0 });
    entry[row._id.status] += row.count;
    entry.total += row.count;
  }
  return counts;
}

/**
 * How many products carry an option group copied from each template. Products keep their own copy,
 * so this is for information only: editing or deleting a template changes none of them.
 */
export async function countTemplateCopies(): Promise<Record<string, number>> {
  const rows = await (await col("products"))
    .aggregate<{ _id: string; count: number }>([
      { $match: { "optionGroups.templateId": { $type: "string" } } },
      { $project: { templateIds: { $setUnion: [{ $filter: { input: "$optionGroups.templateId", as: "id", cond: { $eq: [{ $type: "$$id" }, "string"] } } }, []] } } },
      { $unwind: "$templateIds" },
      { $group: { _id: "$templateIds", count: { $sum: 1 } } },
    ])
    .toArray();
  return Object.fromEntries(rows.map((row) => [row._id, row.count]));
}
