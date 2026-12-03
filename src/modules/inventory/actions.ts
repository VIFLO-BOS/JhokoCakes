"use server";

import { z } from "zod";
import { errors } from "@/lib/result";
import { action } from "@/server/action";
import { audit } from "@/server/audit";
import { RATE_LIMITS } from "@/server/rate-limit";
import { deleteInventoryItem, getInventoryItem, recordMovement, saveInventoryItem } from "@/modules/inventory";
import { MOVEMENT_REASON_LABELS, inventoryItemInputSchema, movementInputSchema } from "@/modules/inventory/types";

/** Staff actions for ingredients and supplies. All need `inventory:write`. */

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, "Unknown item");
const write = { access: "inventory:write", rateLimit: RATE_LIMITS.staffWrite } as const;

export const saveInventoryItemAction = action(
  { name: "inventory.item.save", ...write, input: z.object({ id: objectId.nullable(), data: inventoryItemInputSchema }) },
  async ({ input, user, ip }) => {
    if (input.id) {
      const before = await getInventoryItem(input.id);
      if (!before) throw errors.notFound("That item");
      const item = await saveInventoryItem(input.id, input.data);
      await audit({
        actor: user,
        action: "inventory.item.update",
        entityType: "inventoryItem",
        entityId: item.id,
        summary: `Updated inventory item "${item.name}"`,
        changes: { from: { name: before.name, kind: before.kind, unit: before.unit, reorderLevel: before.reorderLevel, costPerUnit: before.costPerUnit, supplier: before.supplier }, to: { name: item.name, kind: item.kind, unit: item.unit, reorderLevel: item.reorderLevel, costPerUnit: item.costPerUnit, supplier: item.supplier } },
        ip,
      });
      return { id: item.id };
    }
    // A new item starts at zero; its opening quantity is recorded as the first movement so the history is complete.
    const opening = input.data.onHand;
    const item = await saveInventoryItem(null, { ...input.data, onHand: 0 });
    if (opening > 0) await recordMovement({ itemId: item.id, quantity: opening, direction: "in", reason: "adjustment", note: "Opening quantity" }, user);
    await audit({
      actor: user,
      action: "inventory.item.create",
      entityType: "inventoryItem",
      entityId: item.id,
      summary: `Added inventory item "${item.name}"`,
      changes: { name: item.name, kind: item.kind, unit: item.unit, openingQuantity: opening },
      ip,
    });
    return { id: item.id };
  },
);

export const deleteInventoryItemAction = action({ name: "inventory.item.delete", ...write, input: z.object({ id: objectId }) }, async ({ input, user, ip }) => {
  const before = await getInventoryItem(input.id);
  if (!before) throw errors.notFound("That item");
  await deleteInventoryItem(input.id);
  await audit({ actor: user, action: "inventory.item.delete", entityType: "inventoryItem", entityId: input.id, summary: `Deleted inventory item "${before.name}" and its history`, changes: { name: before.name, onHand: before.onHand, unit: before.unit }, ip });
  return { id: input.id };
});

export const recordMovementAction = action({ name: "inventory.movement.record", ...write, input: movementInputSchema }, async ({ input, user, ip }) => {
  const item = await getInventoryItem(input.itemId);
  if (!item) throw errors.notFound("That item");
  const movement = await recordMovement(input, user);
  await audit({
    actor: user,
    action: "inventory.movement.record",
    entityType: "inventoryItem",
    entityId: item.id,
    summary: `${movement.delta > 0 ? "Added" : "Removed"} ${Math.abs(movement.delta)} ${item.unit} of "${item.name}" (${MOVEMENT_REASON_LABELS[movement.reason].toLowerCase()})`,
    changes: { delta: movement.delta, reason: movement.reason, note: movement.note, onHand: { from: Math.round((movement.balanceAfter - movement.delta) * 100) / 100, to: movement.balanceAfter } },
    ip,
  });
  return { balanceAfter: movement.balanceAfter };
});
