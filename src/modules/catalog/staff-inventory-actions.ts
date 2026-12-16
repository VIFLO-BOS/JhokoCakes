"use server";

import { z } from "zod";
import { action } from "@/server/action";
import { audit } from "@/server/audit";
import { RATE_LIMITS } from "@/server/rate-limit";
import { setStockIfUnchanged } from "@/modules/catalog/staff-inventory";

/** Stock changes from the inventory page. Need `inventory:write`; every change is audited. */

const units = z.number().int("Enter a whole number").min(0, "Stock cannot be negative").max(1_000_000, "Enter 1,000,000 or fewer");

export const setInventoryStockAction = action(
  {
    name: "inventory.variant.stock",
    access: "inventory:write",
    rateLimit: RATE_LIMITS.staffWrite,
    input: z.object({
      productId: z.string().regex(/^[a-f0-9]{24}$/i, "Unknown product"),
      variantId: z.string().min(1).max(40),
      /** The count the page showed; the change is refused if it has moved since. */
      expected: z.number().int().min(0).max(1_000_000),
      stock: units,
    }),
  },
  async ({ input, user, ip }) => {
    const changed = await setStockIfUnchanged(input.productId, input.variantId, input.expected, input.stock);
    await audit({
      actor: user,
      action: "product.stock",
      entityType: "product",
      entityId: input.productId,
      summary: `Set stock of "${changed.productName}" (${changed.variantLabel}) to ${input.stock}`,
      changes: { variantId: input.variantId, variant: changed.variantLabel, stock: { from: input.expected, to: input.stock } },
      ip,
    });
    return { stock: input.stock };
  },
);
