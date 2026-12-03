import "server-only";
import type { Filter } from "mongodb";
import { AppError, errors } from "@/lib/result";
import { fromDoc, type CollectionMap } from "@/server/db/collections";
import { col, escapeRegex, newId, toObjectId } from "@/server/db/mongo";
import {
  inventoryItemInputSchema,
  movementInputSchema,
  type InventoryItem,
  type InventoryItemInput,
  type InventoryKind,
  type InventoryMovement,
  type MovementInput,
  type MovementReason,
} from "@/modules/inventory/types";

export * from "@/modules/inventory/types";

/**
 * Ingredients and operational supplies (ARCHITECTURE §9.5). Quantities change only through
 * recorded movements, so the history always explains the number on hand.
 * (Sellable product stock lives on product variants; see `@/modules/catalog`.)
 */

type ItemDoc = CollectionMap["inventoryItems"];

const MAX_ON_HAND = 10_000_000;

/** Quantities are kept to two decimal places. */
function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Which way each reason may move stock. A stock-count adjustment may go either way. */
const REASON_DIRECTION: Record<MovementReason, "in" | "out" | "either"> = {
  purchase: "in",
  usage: "out",
  waste: "out",
  return: "out",
  adjustment: "either",
};

export async function listInventoryItems(options: { query?: string; kind?: InventoryKind; lowOnly?: boolean } = {}): Promise<InventoryItem[]> {
  const and: Filter<ItemDoc>[] = [];
  const query = options.query?.trim().slice(0, 80);
  if (query) {
    const pattern = { $regex: escapeRegex(query), $options: "i" };
    and.push({ $or: [{ name: pattern }, { supplier: pattern }] } as Filter<ItemDoc>);
  }
  if (options.kind) and.push({ kind: options.kind });
  if (options.lowOnly) and.push({ $expr: { $lte: ["$onHand", "$reorderLevel"] } } as Filter<ItemDoc>);
  const filter = (and.length ? { $and: and } : {}) as Filter<ItemDoc>;
  const docs = await (await col("inventoryItems")).find(filter).sort({ name: 1 }).limit(500).toArray();
  return docs.map((doc) => fromDoc(doc) as InventoryItem);
}

export async function getInventoryItem(id: string): Promise<InventoryItem | null> {
  const objectId = toObjectId(id);
  if (!objectId) return null;
  const doc = await (await col("inventoryItems")).findOne({ _id: objectId });
  return doc ? (fromDoc(doc) as InventoryItem) : null;
}

/**
 * Creates an item or updates its details. The quantity on hand is set only when the item is
 * created; afterwards it changes through `recordMovement`, so `input.onHand` is ignored on update.
 */
export async function saveInventoryItem(id: string | null, input: InventoryItemInput): Promise<InventoryItem> {
  const data = inventoryItemInputSchema.parse(input);
  const collection = await col("inventoryItems");
  const now = new Date();
  if (id) {
    const objectId = toObjectId(id);
    if (!objectId) throw errors.notFound("That item");
    const { onHand: _onHand, ...details } = data;
    const result = await collection.findOneAndUpdate({ _id: objectId }, { $set: { ...details, reorderLevel: round2(details.reorderLevel), updatedAt: now } }, { returnDocument: "after" });
    if (!result) throw errors.notFound("That item");
    return fromDoc(result) as InventoryItem;
  }
  const doc: ItemDoc = { _id: newId(), ...data, onHand: round2(data.onHand), reorderLevel: round2(data.reorderLevel), createdAt: now, updatedAt: now };
  await collection.insertOne(doc);
  return fromDoc(doc) as InventoryItem;
}

/** Removes an item together with its movement history. */
export async function deleteInventoryItem(id: string): Promise<void> {
  const objectId = toObjectId(id);
  if (!objectId) throw errors.notFound("That item");
  const result = await (await col("inventoryItems")).deleteOne({ _id: objectId });
  if (result.deletedCount === 0) throw errors.notFound("That item");
  await (await col("inventoryMovements")).deleteMany({ itemId: id });
}

/**
 * Adds or removes stock and records why. The change is one conditional update, so two people
 * recording usage at the same moment can never take the quantity below zero.
 */
export async function recordMovement(input: MovementInput, actor: { id: string; name: string }): Promise<InventoryMovement> {
  const data = movementInputSchema.parse(input);
  const objectId = toObjectId(data.itemId);
  if (!objectId) throw errors.notFound("That item");
  const allowed = REASON_DIRECTION[data.reason];
  if (allowed !== "either" && allowed !== data.direction) {
    throw errors.invalid("That reason does not match the direction.", { reason: [allowed === "in" ? "This reason adds stock. Choose \"Stock in\"." : "This reason removes stock. Choose \"Stock out\"."] });
  }
  const quantity = round2(data.quantity);
  if (quantity <= 0) throw errors.invalid("Enter a quantity of at least 0.01.", { quantity: ["Enter a quantity of at least 0.01."] });
  const delta = data.direction === "in" ? quantity : -quantity;

  const collection = await col("inventoryItems");
  const now = new Date();
  const guard: Filter<ItemDoc> = delta < 0 ? { onHand: { $gte: quantity } } : { onHand: { $lte: MAX_ON_HAND - quantity } };
  const updated = await collection.findOneAndUpdate(
    { _id: objectId, ...guard } as Filter<ItemDoc>,
    [{ $set: { onHand: { $round: [{ $add: ["$onHand", delta] }, 2] }, updatedAt: now } }],
    { returnDocument: "after" },
  );
  if (!updated) {
    const current = await collection.findOne({ _id: objectId }, { projection: { name: 1, onHand: 1, unit: 1 } });
    if (!current) throw errors.notFound("That item");
    const message = delta < 0 ? `Only ${current.onHand} ${current.unit} of ${current.name} on hand. You cannot take out ${quantity}.` : "That would take the quantity on hand above the largest amount the system can hold.";
    throw new AppError("insufficient_stock", message, { fieldErrors: { quantity: [message] }, status: 409 });
  }

  const movement = { _id: newId(), itemId: data.itemId, delta, balanceAfter: updated.onHand, reason: data.reason, note: data.note, byId: actor.id, byName: actor.name, createdAt: now };
  await (await col("inventoryMovements")).insertOne(movement);
  return fromDoc(movement) as InventoryMovement;
}

/** An item's most recent movements, newest first. */
export async function listMovements(itemId: string, limit = 50): Promise<InventoryMovement[]> {
  if (!toObjectId(itemId)) return [];
  const docs = await (await col("inventoryMovements"))
    .find({ itemId })
    .sort({ createdAt: -1 })
    .limit(Math.min(200, Math.max(1, limit)))
    .toArray();
  return docs.map((doc) => fromDoc(doc) as InventoryMovement);
}
