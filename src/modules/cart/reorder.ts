import "server-only";
import { AppError } from "@/lib/result";
import { logger } from "@/server/logger";
import { getProductsByIds, type OptionGroup, type Product } from "@/modules/catalog";
import { addToCart, getCartView } from "@/modules/cart";
import type { AddToCartInput, Selection } from "@/modules/cart/types";
import { getReorderLines, type ReorderSourceLine } from "@/modules/orders/account-queries";
import { applicableGroups } from "@/modules/pricing/engine";

/**
 * "Order again" for a customer's earlier order. Each line's saved selections (size, choices,
 * message) are matched against the live catalogue and added through the normal cart path, which
 * validates and prices them on the server. Nothing about price is carried over.
 *
 * Reference photos are not copied: they were private uploads tied to the earlier order, so a line
 * that needs one asks the customer to add a new photo instead.
 */

export type ReorderAdded = { name: string; quantity: number; note: string | null };
export type ReorderSkipped = { name: string; reason: string; productHref: string | null };
export type ReorderOutcome = {
  orderNumber: string;
  added: ReorderAdded[];
  skipped: ReorderSkipped[];
  /** Units now in the cart that can be bought, for the header badge. */
  itemCount: number;
};

type Prepared = { ok: true; input: AddToCartInput; droppedPhotos: boolean } | { ok: false; reason: string };

/**
 * The choice ids whose labels, joined with ", " in the order they were picked, give `text`.
 * Null when any part no longer matches an active choice.
 */
function matchChoices(group: OptionGroup, text: string): string[] | null {
  const wanted = text.trim();
  if (!wanted) return [];
  const active = group.choices.filter((choice) => choice.isActive).sort((a, b) => b.label.length - a.label.length);
  const exact = active.find((choice) => choice.label === wanted);
  if (exact) return [exact.id];

  const picked: string[] = [];
  const walk = (rest: string): boolean => {
    if (rest === "") return true;
    for (const choice of active) {
      if (picked.includes(choice.id)) continue;
      const whole = rest === choice.label;
      if (!whole && !rest.startsWith(`${choice.label}, `)) continue;
      picked.push(choice.id);
      if (walk(whole ? "" : rest.slice(choice.label.length + 2))) return true;
      picked.pop();
    }
    return false;
  };
  return walk(wanted) ? [...picked] : null;
}

function productHref(product: Product | null): string | null {
  return product && product.status === "published" ? `/product/${product.slug}` : null;
}

function prepare(line: ReorderSourceLine, product: Product | null): Prepared {
  if (!line.productRef) return { ok: false, reason: "This was made to a quotation, so it cannot be ordered again from the shop. Send us a new custom order request instead." };
  if (!product || product.status !== "published") return { ok: false, reason: "This product is no longer on sale." };

  const activeVariants = product.variants.filter((variant) => variant.isActive);
  const variant = activeVariants.find((candidate) => candidate.id === line.variantRef) ?? (line.variantLabel ? activeVariants.find((candidate) => candidate.label === line.variantLabel) : undefined);
  if (!variant) {
    return { ok: false, reason: line.variantLabel ? `The ${line.variantLabel} size is no longer offered. Open the product to choose another.` : "The size you ordered is no longer offered. Open the product to choose another." };
  }

  const groups = applicableGroups(product, variant.id);
  const selections: Selection[] = [];
  let droppedPhotos = false;

  for (const saved of line.customisations) {
    const group = groups.find((candidate) => candidate.key === saved.groupKey);
    if (!group) return { ok: false, reason: `“${saved.groupLabel}” is no longer offered for this product. Open the product to choose again.` };

    if (group.kind === "single" || group.kind === "multi" || group.kind === "colour") {
      const choiceIds = matchChoices(group, saved.choiceLabel ?? "");
      if (choiceIds === null) return { ok: false, reason: `Your choice for “${group.label}” (${saved.choiceLabel}) is no longer offered. Open the product to choose again.` };
      if (choiceIds.length) selections.push({ groupId: group.id, choiceIds });
    } else if (group.kind === "text") {
      const text = (saved.textValue ?? "").trim();
      if (text) selections.push({ groupId: group.id, text });
    } else if (group.kind === "number") {
      const value = Number.parseInt(saved.textValue ?? "", 10);
      if (Number.isInteger(value)) selections.push({ groupId: group.id, number: value });
    } else if (saved.hasAssets) {
      // An image group: the photos from the earlier order are not reused.
      if (group.required) return { ok: false, reason: `This needs a new reference photo for “${group.label}”. Open the product to add one.` };
      droppedPhotos = true;
    }
  }

  return {
    ok: true,
    input: { productId: product.id, variantId: variant.id, selections, quantity: line.quantity, note: line.note ?? "" },
    droppedPhotos,
  };
}

/** Adds every still-purchasable line of the customer's order to their cart. Null when the order is not theirs. */
export async function reorderFromOrder(userId: string, orderId: string): Promise<ReorderOutcome | null> {
  const source = await getReorderLines(userId, orderId);
  if (!source) return null;

  const products = await getProductsByIds(source.lines.map((line) => line.productRef).filter((id): id is string => Boolean(id)));
  const added: ReorderAdded[] = [];
  const skipped: ReorderSkipped[] = [];
  let itemCount: number | null = null;

  // One at a time: each addition reads the cart the previous one saved.
  for (const line of source.lines) {
    const product = line.productRef ? (products.get(line.productRef) ?? null) : null;
    const prepared = prepare(line, product);
    if (!prepared.ok) {
      skipped.push({ name: line.name, reason: prepared.reason, productHref: productHref(product) });
      continue;
    }
    try {
      const cart = await addToCart(prepared.input);
      itemCount = cart.itemCount;
      added.push({ name: line.name, quantity: line.quantity, note: prepared.droppedPhotos ? "Added without the reference photos from your earlier order." : null });
    } catch (error) {
      if (error instanceof AppError) {
        const reason = error.code === "option_invalid" ? `${error.message} Open the product to choose again.` : error.message;
        skipped.push({ name: line.name, reason, productHref: productHref(product) });
        continue;
      }
      logger.error("reorder.line_failed", { orderId, itemId: line.id, error });
      skipped.push({ name: line.name, reason: "We could not add this right now. Please try again.", productHref: productHref(product) });
    }
  }

  if (itemCount === null) itemCount = (await getCartView()).itemCount;
  return { orderNumber: source.orderNumber, added, skipped, itemCount };
}
