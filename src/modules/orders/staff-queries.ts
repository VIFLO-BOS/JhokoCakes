import "server-only";
import { prisma } from "@/server/db/prisma";
import { isOrderId } from "@/modules/orders";

/** Read-only lookups for the staff order page that the main orders module does not cover. */

export type OrderQuotationLink = {
  quotationId: string;
  quoteNumber: string;
  /** MongoDB id of the custom-order request the quotation answered. */
  inquiryRef: string;
};

/** The quotation an order was created from, when it came from the Custom Order Studio. */
export async function getQuotationForOrder(orderId: string): Promise<OrderQuotationLink | null> {
  if (!isOrderId(orderId)) return null;
  const row = await prisma.quotation.findUnique({ where: { orderId }, select: { id: true, quoteNumber: true, inquiryRef: true } });
  return row ? { quotationId: row.id, quoteNumber: row.quoteNumber, inquiryRef: row.inquiryRef } : null;
}
