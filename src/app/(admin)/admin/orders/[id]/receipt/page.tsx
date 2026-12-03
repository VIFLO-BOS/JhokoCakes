import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ArrowLeft } from "lucide-react";
import { can } from "@/server/auth/permissions";
import { getCurrentUserFresh, requireStaff } from "@/server/auth/session";
import { getOrderForStaff } from "@/modules/orders";
import { getSettings } from "@/modules/settings";
import { Alert } from "@/components/ui/alert";
import { PrintButton } from "@/components/admin/orders/print-button";
import { Receipt, RECEIPT_PRINT_CSS } from "@/components/admin/orders/receipt";

type Params = Promise<{ id: string }>;

const loadOrder = cache((id: string) => getOrderForStaff(id));

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const user = await getCurrentUserFresh();
  if (!can(user, "order:read")) return { title: "Receipt" };
  const order = await loadOrder(id);
  return { title: order ? `Receipt ${order.orderNumber}` : "Order not found" };
}

/** A printable receipt for one order (ARCHITECTURE §6.5). Printing hides the dashboard frame and this toolbar. */
export default async function OrderReceiptPage({ params }: { params: Params }) {
  const { id } = await params;
  const user = await requireStaff("order:read", `/admin/orders/${encodeURIComponent(id)}/receipt`);
  const [order, business] = await Promise.all([loadOrder(id), getSettings("business")]);
  if (!order) notFound();

  return (
    <div className="min-w-0">
      <style>{RECEIPT_PRINT_CSS}</style>

      <div className="no-print mx-auto mb-6 grid w-full max-w-3xl min-w-0 gap-4">
        <div className="flex min-w-0 flex-col gap-3 2xs:flex-row 2xs:items-center 2xs:justify-between">
          <Link href={`/admin/orders/${order.id}`} className="inline-flex min-h-11 w-fit items-center gap-1.5 text-sm font-medium text-cocoa hover:text-espresso">
            <ArrowLeft aria-hidden="true" className="size-4 shrink-0" />
            Back to order {order.orderNumber}
          </Link>
          <PrintButton />
        </div>
        {business.isPlaceholder ? (
          <Alert
            tone="warning"
            title="These are still the sample business details"
            action={
              can(user, "settings:write") ? (
                <Link href="/admin/settings" className="inline-flex min-h-11 items-center font-semibold text-espresso underline decoration-line-strong underline-offset-4">
                  Update business details
                </Link>
              ) : null
            }
          >
            The name, address and contact details at the top of the receipt come from Settings. {can(user, "settings:write") ? "Replace them before giving receipts to customers." : "Ask the owner to replace them before giving receipts to customers."}
          </Alert>
        ) : null}
      </div>

      <Receipt order={order} business={business} printedAt={new Date()} />
    </div>
  );
}
