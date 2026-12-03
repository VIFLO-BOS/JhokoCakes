import { z } from "zod";
import { MAX_AMOUNT_KOBO } from "@/lib/money";

/**
 * Ingredients and operational supplies, adjusted by staff.
 * (Sellable product stock is tracked on product variants, not here.)
 */

export const INVENTORY_UNITS = ["kg", "g", "l", "ml", "pieces", "packs", "boxes", "trays", "bottles", "rolls"] as const;
export type InventoryUnit = (typeof INVENTORY_UNITS)[number];

export const INVENTORY_KINDS = ["ingredient", "packaging", "supply"] as const;
export type InventoryKind = (typeof INVENTORY_KINDS)[number];
export const INVENTORY_KIND_LABELS: Record<InventoryKind, string> = {
  ingredient: "Ingredient",
  packaging: "Packaging",
  supply: "Operational supply",
};

export const inventoryItemSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(2, "Name this item").max(80),
  kind: z.enum(INVENTORY_KINDS).default("ingredient"),
  unit: z.enum(INVENTORY_UNITS).default("kg"),
  /** Quantity on hand, to two decimal places at most. */
  onHand: z.number().min(0).max(10_000_000),
  reorderLevel: z.number().min(0).max(10_000_000).default(0),
  /** Kobo per unit. */
  costPerUnit: z.number().int().min(0).max(MAX_AMOUNT_KOBO).default(0),
  supplier: z.string().trim().max(120).default(""),
  note: z.string().trim().max(400).default(""),
  isActive: z.boolean().default(true),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type InventoryItem = z.infer<typeof inventoryItemSchema>;

export const inventoryItemInputSchema = inventoryItemSchema.omit({ id: true, createdAt: true, updatedAt: true });
export type InventoryItemInput = z.infer<typeof inventoryItemInputSchema>;

export const MOVEMENT_REASONS = ["purchase", "usage", "waste", "adjustment", "return"] as const;
export type MovementReason = (typeof MOVEMENT_REASONS)[number];
export const MOVEMENT_REASON_LABELS: Record<MovementReason, string> = {
  purchase: "Purchase received",
  usage: "Used in production",
  waste: "Waste or spoilage",
  adjustment: "Stock count adjustment",
  return: "Returned to supplier",
};

export const inventoryMovementSchema = z.object({
  id: z.string(),
  itemId: z.string(),
  /** Positive adds stock; negative removes it. */
  delta: z.number(),
  balanceAfter: z.number(),
  reason: z.enum(MOVEMENT_REASONS),
  note: z.string().max(400),
  byId: z.string(),
  byName: z.string(),
  createdAt: z.date(),
});
export type InventoryMovement = z.infer<typeof inventoryMovementSchema>;

export const movementInputSchema = z.object({
  itemId: z.string().regex(/^[a-f0-9]{24}$/i),
  /** How much, always entered as a positive number; the reason decides the direction (adjustment may be either). */
  quantity: z.number().positive("Enter a quantity greater than zero").max(10_000_000),
  direction: z.enum(["in", "out"]),
  reason: z.enum(MOVEMENT_REASONS),
  note: z.string().trim().max(400).default(""),
});
export type MovementInput = z.infer<typeof movementInputSchema>;
