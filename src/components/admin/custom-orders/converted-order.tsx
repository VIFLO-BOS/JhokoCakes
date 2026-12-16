import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { formatMoney } from "@/lib/money";
import type { OrderView } from "@/modules/orders/types";
import { DefinitionList } from "@/components/data/definition-list";
import { StatusBadge } from "@/components/data/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Panel, PanelHeader } from "@/components/ui/card";

/** The order a request became, in brief, with the way into it. Every figure is the order's own. */
export function ConvertedOrder({ orderId, order }: { orderId: string; order: OrderView | null }) {
  if (!order) {
    return (
      <Panel>
        <PanelHeader title="Order" />
        <p className="text-sm text-cocoa">This request is linked to an order that could not be loaded.</p>
        <Link href={`/admin/orders/${orderId}`} className={buttonVariants({ variant: "secondary", className: "mt-3" })}>
          Try the order page
        </Link>
      </Panel>
    );
  }

  return (
    <Panel>
      <PanelHeader title={`Order ${order.orderNumber}`} description="Created when the customer accepted the quotation." />
      <div className="mb-4 flex min-w-0 flex-wrap gap-2">
        <StatusBadge kind="order" status={order.status} size="sm" />
        <StatusBadge kind="orderPayment" status={order.paymentStatus} size="sm" />
      </div>
      <DefinitionList
        items={[
          { label: "Total", value: <span className="price-figures">{formatMoney(order.total)}</span> },
          ...(order.depositRequired !== null ? [{ label: "Deposit", value: <span className="price-figures">{formatMoney(order.depositRequired)}</span> }] : []),
          { label: "Paid", value: <span className="price-figures">{formatMoney(order.amountPaid)}</span> },
          { label: "Still to pay", value: <span className="price-figures">{formatMoney(order.balanceDue)}</span> },
          { label: "For", value: order.scheduledLabel },
        ]}
      />
      <Link href={`/admin/orders/${order.id}`} className={buttonVariants({ fullWidth: true, className: "mt-4" })}>
        Open the order
        <ArrowUpRight aria-hidden="true" />
      </Link>
    </Panel>
  );
}
