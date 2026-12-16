"use server";

import { z } from "zod";
import { formatMoney } from "@/lib/money";
import { errors } from "@/lib/result";
import { action } from "@/server/action";
import { audit } from "@/server/audit";
import { claimUploads } from "@/server/media";
import { RATE_LIMITS } from "@/server/rate-limit";
import {
  createCategory,
  createProduct,
  deleteCategory,
  deleteOptionTemplate,
  deleteProduct,
  duplicateProduct,
  getCategoryById,
  getProductById,
  reorderCategories,
  saveOptionTemplate,
  setProductBadges,
  setProductStatus,
  setVariantStock,
  updateCategory,
  updateProduct,
} from "@/modules/catalog";
import { PRODUCT_STATUSES, categoryInputSchema, optionTemplateGroupSchema, productInputSchema, type Product } from "@/modules/catalog/types";

/**
 * Staff actions for the catalogue. Each one checks `catalog:write` (stock: `inventory:write`) again
 * on the server, runs the module function (which invalidates the caches it affects) and records an audit entry.
 */

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, "Unknown item");
const write = { access: "catalog:write", rateLimit: RATE_LIMITS.staffWrite } as const;

/** Names of the top-level fields whose value differs between two records. */
function changedFields(before: Record<string, unknown>, after: Record<string, unknown>, ignore: string[] = []): string[] {
  const skip = new Set(["updatedAt", "version", ...ignore]);
  return Object.keys(after).filter((key) => !skip.has(key) && JSON.stringify(before[key]) !== JSON.stringify(after[key]));
}

function priceSummary(product: Pick<Product, "minPrice" | "maxPrice">): string {
  return product.minPrice === product.maxPrice ? formatMoney(product.minPrice) : `${formatMoney(product.minPrice)} to ${formatMoney(product.maxPrice)}`;
}

// ─────────────────────────────── Products ───────────────────────────────

export const createProductAction = action({ name: "catalog.product.create", ...write, input: productInputSchema }, async ({ input, user, ip }) => {
  const product = await createProduct(input);
  await claimUploads(product.images.map((image) => image.publicId));
  await audit({
    actor: user,
    action: "product.create",
    entityType: "product",
    entityId: product.id,
    summary: `Created product "${product.name}" as a draft`,
    changes: { name: product.name, slug: product.slug, category: product.categoryName, price: priceSummary(product), variants: product.variants.length, optionGroups: product.optionGroups.length },
    ip,
  });
  return { id: product.id, slug: product.slug, version: product.version };
});

export const updateProductAction = action(
  { name: "catalog.product.update", ...write, input: z.object({ id: objectId, expectedVersion: z.number().int().min(1), data: productInputSchema }) },
  async ({ input, user, ip }) => {
    const before = await getProductById(input.id);
    if (!before) throw errors.notFound("That product");
    const product = await updateProduct(input.id, input.data, input.expectedVersion);
    await claimUploads(product.images.map((image) => image.publicId));
    const fields = changedFields(before, product, ["minPrice", "maxPrice", "categorySlug", "previousSlugs"]);
    await audit({
      actor: user,
      action: "product.update",
      entityType: "product",
      entityId: product.id,
      summary: `Updated product "${product.name}"`,
      changes: {
        fields,
        ...(before.name !== product.name ? { name: { from: before.name, to: product.name } } : {}),
        ...(before.slug !== product.slug ? { slug: { from: before.slug, to: product.slug } } : {}),
        ...(before.minPrice !== product.minPrice || before.maxPrice !== product.maxPrice ? { price: { from: priceSummary(before), to: priceSummary(product) } } : {}),
      },
      ip,
    });
    return { id: product.id, slug: product.slug, version: product.version, status: product.status };
  },
);

export const setProductStatusAction = action(
  { name: "catalog.product.status", ...write, input: z.object({ id: objectId, status: z.enum(PRODUCT_STATUSES) }) },
  async ({ input, user, ip }) => {
    const before = await getProductById(input.id);
    if (!before) throw errors.notFound("That product");
    const product = await setProductStatus(input.id, input.status);
    await audit({
      actor: user,
      action: `product.${input.status === "published" ? "publish" : input.status === "archived" ? "archive" : "unpublish"}`,
      entityType: "product",
      entityId: product.id,
      summary: `Changed "${product.name}" from ${before.status} to ${product.status}`,
      changes: { status: { from: before.status, to: product.status } },
      ip,
    });
    return { id: product.id, slug: product.slug, version: product.version, status: product.status };
  },
);

export const setProductBadgesAction = action(
  {
    name: "catalog.product.badges",
    ...write,
    input: z.object({ id: objectId, badges: z.object({ bestseller: z.boolean(), isNew: z.boolean(), featured: z.boolean(), limited: z.boolean() }).partial() }),
  },
  async ({ input, user, ip }) => {
    const before = await getProductById(input.id);
    if (!before) throw errors.notFound("That product");
    await setProductBadges(input.id, input.badges);
    await audit({
      actor: user,
      action: "product.badges",
      entityType: "product",
      entityId: input.id,
      summary: `Changed badges on "${before.name}"`,
      changes: { from: before.badges, to: { ...before.badges, ...input.badges } },
      ip,
    });
    return { id: input.id, version: before.version + 1 };
  },
);

/** Units on hand are inventory work: the same permission as the inventory page's stock action. */
export const setVariantStockAction = action(
  { name: "catalog.product.stock", access: "inventory:write", rateLimit: RATE_LIMITS.staffWrite, input: z.object({ productId: objectId, variantId: z.string().min(1).max(40), stock: z.number().int("Enter a whole number").min(0, "Stock cannot be negative").max(1_000_000) }) },
  async ({ input, user, ip }) => {
    const before = await getProductById(input.productId);
    const variant = before?.variants.find((entry) => entry.id === input.variantId);
    if (!before || !variant) throw errors.notFound("That size or pack");
    await setVariantStock(input.productId, input.variantId, input.stock);
    await audit({
      actor: user,
      action: "product.stock",
      entityType: "product",
      entityId: input.productId,
      summary: `Set stock of "${before.name}" (${variant.label}) to ${input.stock}`,
      changes: { variantId: variant.id, variant: variant.label, stock: { from: variant.stock, to: input.stock } },
      ip,
    });
    return { stock: input.stock };
  },
);

export const duplicateProductAction = action({ name: "catalog.product.duplicate", ...write, input: z.object({ id: objectId }) }, async ({ input, user, ip }) => {
  const copy = await duplicateProduct(input.id);
  await audit({ actor: user, action: "product.duplicate", entityType: "product", entityId: copy.id, summary: `Duplicated a product as "${copy.name}"`, changes: { sourceId: input.id, slug: copy.slug }, ip });
  return { id: copy.id, name: copy.name };
});

export const deleteProductAction = action({ name: "catalog.product.delete", ...write, input: z.object({ id: objectId }) }, async ({ input, user, ip }) => {
  const before = await getProductById(input.id);
  if (!before) throw errors.notFound("That product");
  await deleteProduct(input.id);
  await audit({ actor: user, action: "product.delete", entityType: "product", entityId: input.id, summary: `Deleted product "${before.name}"`, changes: { name: before.name, slug: before.slug, status: before.status }, ip });
  return { id: input.id };
});

// ─────────────────────────────── Categories ───────────────────────────────

export const saveCategoryAction = action(
  { name: "catalog.category.save", ...write, input: z.object({ id: objectId.nullable(), data: categoryInputSchema }) },
  async ({ input, user, ip }) => {
    const before = input.id ? await getCategoryById(input.id) : null;
    if (input.id && !before) throw errors.notFound("That category");
    const category = input.id ? await updateCategory(input.id, input.data) : await createCategory(input.data);
    if (category.image) await claimUploads([category.image.publicId]);
    await audit({
      actor: user,
      action: before ? "category.update" : "category.create",
      entityType: "category",
      entityId: category.id,
      summary: before ? `Updated category "${category.name}"` : `Created category "${category.name}"`,
      changes: before ? { fields: changedFields(before, category) } : { name: category.name, slug: category.slug },
      ip,
    });
    return { id: category.id, slug: category.slug };
  },
);

export const deleteCategoryAction = action({ name: "catalog.category.delete", ...write, input: z.object({ id: objectId }) }, async ({ input, user, ip }) => {
  const before = await getCategoryById(input.id);
  if (!before) throw errors.notFound("That category");
  await deleteCategory(input.id);
  await audit({ actor: user, action: "category.delete", entityType: "category", entityId: input.id, summary: `Deleted category "${before.name}"`, changes: { name: before.name, slug: before.slug }, ip });
  return { id: input.id };
});

export const reorderCategoriesAction = action(
  { name: "catalog.category.reorder", ...write, input: z.object({ orderedIds: z.array(objectId).min(1).max(200) }) },
  async ({ input, user, ip }) => {
    await reorderCategories(input.orderedIds);
    await audit({ actor: user, action: "category.reorder", entityType: "category", summary: "Changed the display order of categories", changes: { orderedIds: input.orderedIds }, ip });
    return { count: input.orderedIds.length };
  },
);

// ─────────────────────────────── Option templates ───────────────────────────────

export const saveOptionTemplateAction = action(
  { name: "catalog.template.save", ...write, input: z.object({ id: objectId.nullable(), name: z.string().trim().min(2, "Name the template").max(80), group: optionTemplateGroupSchema }) },
  async ({ input, user, ip }) => {
    // A template is not tied to one product's sizes.
    const template = await saveOptionTemplate(input.id, input.name, { ...input.group, appliesToVariantIds: [], templateId: undefined });
    await audit({
      actor: user,
      action: input.id ? "option_template.update" : "option_template.create",
      entityType: "optionTemplate",
      entityId: template.id,
      summary: `Saved option template "${template.name}"`,
      changes: { name: template.name, kind: template.group.kind, choices: template.group.choices.length },
      ip,
    });
    return { id: template.id, name: template.name, group: template.group };
  },
);

export const deleteOptionTemplateAction = action({ name: "catalog.template.delete", ...write, input: z.object({ id: objectId }) }, async ({ input, user, ip }) => {
  await deleteOptionTemplate(input.id);
  await audit({ actor: user, action: "option_template.delete", entityType: "optionTemplate", entityId: input.id, summary: "Deleted an option template", ip });
  return { id: input.id };
});
