import "server-only";
import { prisma } from "@/server/db/prisma";
import { isOrderId } from "@/modules/orders";

/**
 * Reads for the customer's own order pages that the main orders module does not offer. Every
 * function takes the account id from the caller's session: never pass an id from a request alone.
 */

/** One line of an earlier order as it was configured, for ordering it again. No prices: the cart prices it afresh. */
export type ReorderSourceLine = {
  id: string;
  name: string;
  /** MongoDB product id at the time of sale. Null for quotation line items. */
  productRef: string | null;
  variantRef: string | null;
  variantLabel: string | null;
  quantity: number;
  note: string | null;
  customisations: {
    groupKey: string;
    groupLabel: string;
    kind: string;
    /** Chosen labels joined with ", " (single, multi and colour groups). */
    choiceLabel: string | null;
    /** Free text, or a number written as text. */
    textValue: string | null;
    /** True when reference photos were attached. */
    hasAssets: boolean;
  }[];
};

/** The lines of one of the customer's own orders, as configured. Null for anyone else's order. */
export async function getReorderLines(userId: string, orderId: string): Promise<{ orderNumber: string; lines: ReorderSourceLine[] } | null> {
  if (!isOrderId(orderId)) return null;
  const order = await prisma.order.findFirst({
    where: { id: orderId, userId },
    select: {
      orderNumber: true,
      items: {
        orderBy: { position: "asc" },
        select: {
          id: true,
          name: true,
          productRef: true,
          variantRef: true,
          variantLabel: true,
          quantity: true,
          note: true,
          customisations: { orderBy: { position: "asc" }, select: { groupKey: true, groupLabel: true, kind: true, choiceLabel: true, textValue: true, assets: true } },
        },
      },
    },
  });
  if (!order) return null;
  return {
    orderNumber: order.orderNumber,
    lines: order.items.map((item) => ({
      id: item.id,
      name: item.name,
      productRef: item.productRef,
      variantRef: item.variantRef,
      variantLabel: item.variantLabel,
      quantity: item.quantity,
      note: item.note,
      customisations: item.customisations.map((row) => ({
        groupKey: row.groupKey,
        groupLabel: row.groupLabel,
        kind: row.kind,
        choiceLabel: row.choiceLabel,
        textValue: row.textValue,
        hasAssets: Array.isArray(row.assets) && row.assets.length > 0,
      })),
    })),
  };
}
