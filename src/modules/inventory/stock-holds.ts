import "server-only";
import { fromDoc, type StockHold } from "@/server/db/collections";
import { col, newId, toObjectId } from "@/server/db/mongo";
import { invalidate, tags } from "@/server/cache";
import { logger } from "@/server/logger";

/**
 * Stock holds for sellable products (ARCHITECTURE §8.5, §9.5).
 *
 * A checkout sets stock aside before the order is written to PostgreSQL. The hold is then
 * committed when payment succeeds, or released when the order expires or is cancelled.
 *
 * Every step is a single-document conditional update, so this works on a standalone MongoDB
 * and cannot oversell: a decrement only happens `where stock >= quantity`. Each line records
 * whether its decrement was applied, which makes release exact and safe to repeat. Holds carry
 * an expiry, so an abandoned checkout can never lock stock for good.
 */

export type HoldLine = { productId: string; variantId: string; quantity: number };

export type HoldResult = { ok: true; holdId: string } | { ok: false; productId: string; variantId: string; available: number };

async function decrement(line: HoldLine): Promise<boolean> {
  const productId = toObjectId(line.productId);
  if (!productId) return false;
  const result = await (await col("products")).updateOne(
    { _id: productId, variants: { $elemMatch: { id: line.variantId, stock: { $gte: line.quantity } } } },
    { $inc: { "variants.$.stock": -line.quantity } },
  );
  return result.modifiedCount === 1;
}

async function restore(line: HoldLine): Promise<void> {
  const productId = toObjectId(line.productId);
  if (!productId) return;
  await (await col("products")).updateOne({ _id: productId, "variants.id": line.variantId }, { $inc: { "variants.$.stock": line.quantity } });
}

async function currentStock(line: HoldLine): Promise<number> {
  const productId = toObjectId(line.productId);
  if (!productId) return 0;
  const doc = await (await col("products")).findOne({ _id: productId }, { projection: { variants: 1 } });
  return doc?.variants.find((variant) => variant.id === line.variantId)?.stock ?? 0;
}

/**
 * Sets stock aside for a checkout. `checkoutKey` is the order's idempotency key, so a repeated
 * request returns the same hold instead of taking stock twice.
 * `lines` must contain stocked products only.
 */
export async function holdStock(checkoutKey: string, lines: HoldLine[], expiresAt: Date): Promise<HoldResult> {
  const holds = await col("stockHolds");
  const existing = await holds.findOne({ checkoutKey });
  if (existing && (existing.status === "held" || existing.status === "committed")) return { ok: true, holdId: existing._id.toHexString() };
  if (existing) await releaseHoldById(existing._id.toHexString());

  const now = new Date();
  const _id = existing?._id ?? newId();
  const holdLines = lines.map((line) => ({ ...line, applied: false }));
  await holds.updateOne(
    { _id },
    { $set: { checkoutKey, orderId: null, lines: holdLines, status: "pending", expiresAt, updatedAt: now }, $setOnInsert: { createdAt: now } },
    { upsert: true },
  );

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]!;
    const taken = await decrement(line);
    if (!taken) {
      // Give back what this attempt already took, then report which item fell short.
      await releaseHoldById(_id.toHexString());
      return { ok: false, productId: line.productId, variantId: line.variantId, available: await currentStock(line) };
    }
    await holds.updateOne({ _id }, { $set: { [`lines.${index}.applied`]: true, updatedAt: new Date() } });
  }

  await holds.updateOne({ _id }, { $set: { status: "held", updatedAt: new Date() } });
  invalidate(tags.products);
  return { ok: true, holdId: _id.toHexString() };
}

/**
 * Takes a released hold's stock again, for an expired order whose payment arrived late.
 * Returns false when the stock is no longer there (the order cannot be revived).
 * A checkout that never held stock has nothing to re-hold and returns true.
 */
export async function reholdStock(checkoutKey: string, expiresAt: Date): Promise<boolean> {
  const existing = await (await col("stockHolds")).findOne({ checkoutKey });
  if (!existing) return true;
  if (existing.status === "held" || existing.status === "committed") return true;
  const result = await holdStock(checkoutKey, existing.lines.map(({ productId, variantId, quantity }) => ({ productId, variantId, quantity })), expiresAt);
  if (result.ok && existing.orderId) await attachHoldToOrder(checkoutKey, existing.orderId, expiresAt);
  return result.ok;
}

/** Links a hold to its order and extends it to the order's payment window. */
export async function attachHoldToOrder(checkoutKey: string, orderId: string, expiresAt: Date): Promise<void> {
  await (await col("stockHolds")).updateOne({ checkoutKey }, { $set: { orderId, expiresAt, updatedAt: new Date() } });
}

async function releaseHoldById(holdId: string): Promise<void> {
  const _id = toObjectId(holdId);
  if (!_id) return;
  const holds = await col("stockHolds");
  const hold = await holds.findOne({ _id });
  if (!hold || hold.status === "released" || hold.status === "committed") return;
  for (let index = 0; index < hold.lines.length; index += 1) {
    const line = hold.lines[index]!;
    if (!line.applied) continue;
    // Clear the flag first, and only restore if this call was the one that cleared it:
    // two concurrent releases can never both give the stock back.
    const claimed = await holds.updateOne({ _id, [`lines.${index}.applied`]: true }, { $set: { [`lines.${index}.applied`]: false, updatedAt: new Date() } });
    if (claimed.modifiedCount === 1) await restore(line);
  }
  await holds.updateOne({ _id, status: { $in: ["pending", "held"] } }, { $set: { status: "released", updatedAt: new Date() } });
  invalidate(tags.products);
}

/** Gives a checkout's stock back. Safe to repeat. */
export async function releaseHold(checkoutKey: string): Promise<void> {
  const hold = await (await col("stockHolds")).findOne({ checkoutKey }, { projection: { _id: 1 } });
  if (hold) await releaseHoldById(hold._id.toHexString());
}

/** Makes a hold permanent once the order is paid: the stock is sold. Safe to repeat. */
export async function commitHold(checkoutKey: string): Promise<void> {
  await (await col("stockHolds")).updateOne({ checkoutKey, status: "held" }, { $set: { status: "committed", updatedAt: new Date() } });
}

/**
 * Puts a committed hold's stock back on the shelf, when staff choose to restock after a
 * cancellation or refund. Safe to repeat.
 */
export async function restockCommittedHold(checkoutKey: string): Promise<boolean> {
  const holds = await col("stockHolds");
  const claimed = await holds.findOneAndUpdate({ checkoutKey, status: "committed" }, { $set: { status: "released", updatedAt: new Date() } });
  if (!claimed) return false;
  for (const line of claimed.lines) if (line.applied) await restore(line);
  invalidate(tags.products);
  return true;
}

/**
 * Releases holds whose time has run out and that never became an order, or whose order is
 * known to be dead. `isOrderLive` tells us whether an attached order is still awaiting payment.
 */
export async function sweepExpiredHolds(isOrderLive: (orderId: string) => Promise<boolean>, limit = 100): Promise<number> {
  const holds = await col("stockHolds");
  const stale = await holds
    .find({ status: { $in: ["pending", "held"] }, expiresAt: { $lt: new Date() } })
    .limit(limit)
    .toArray();
  let released = 0;
  for (const doc of stale) {
    const hold = fromDoc(doc) as StockHold;
    try {
      if (hold.orderId && (await isOrderLive(hold.orderId))) continue;
      await releaseHoldById(hold.id);
      released += 1;
    } catch (error) {
      logger.error("stock_hold.sweep_failed", { holdId: hold.id, error });
    }
  }
  return released;
}
