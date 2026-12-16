import { notFound, redirect } from "next/navigation";
import { requireStaff } from "@/server/auth/session";
import { getQuotation } from "@/modules/custom-orders/quotations";

/**
 * Quotations are built and sent on their request's page. This address (ARCHITECTURE §6.5) finds
 * the request a quotation belongs to and goes there.
 */
export default async function AdminQuotationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireStaff("inquiry:read", `/admin/quotations/${encodeURIComponent(id)}`);
  const quotation = await getQuotation(id);
  if (!quotation) notFound();
  redirect(`/admin/custom-orders/${quotation.inquiryId}`);
}
