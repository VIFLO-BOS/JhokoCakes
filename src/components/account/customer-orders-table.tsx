import { Package } from "lucide-react";
import { formatDateKey, formatInstant } from "@/lib/dates";
import type { OrderListRow } from "@/modules/orders/types";
import { EmptyState } from "@/components/data/empty-state";
import { Money } from "@/components/data/money";
import { ResponsiveTable, type TableColumn } from "@/components/data/responsive-table";
import { StatusBadge } from "@/components/data/status-badge";
import { PillLink } from "@/components/noir/pill-button";

/** The customer's own orders: a table from 768px, hairline cards below. Each row opens the order. */
export function CustomerOrdersTable({ rows, emptyPage = false }: { rows: OrderListRow[]; emptyPage?: boolean }) {
  const columns: TableColumn<OrderListRow>[] = [
    {
      key: "order",
      header: "Order",
      primary: true,
      cell: (row) => (
        <span className="flex min-w-0 flex-col">
          <span className="font-medium break-anywhere">{row.orderNumber}</span>
          <span className="text-sm font-normal text-fg-60">Placed {formatInstant(row.placedAt, "date")}</span>
        </span>
      ),
    },
    {
      key: "items",
      header: "Items",
      className: "max-w-72",
      cell: (row) => <span className="line-clamp-2 text-fg-80">{row.itemSummary}</span>,
    },
    {
      key: "scheduled",
      header: "For",
      cell: (row) => (
        <span className="flex min-w-0 flex-col md:whitespace-nowrap">
          <span className="text-fg-80">{formatDateKey(row.scheduledDate, "medium")}</span>
          <span className="text-sm text-fg-60">{row.fulfilmentMethod === "DELIVERY" ? "Delivery" : "Pickup"}</span>
        </span>
      ),
    },
    { key: "status", header: "Status", cell: (row) => <StatusBadge kind="order" status={row.status} size="sm" /> },
    { key: "payment", header: "Payment", cell: (row) => <StatusBadge kind="orderPayment" status={row.paymentStatus} size="sm" /> },
    { key: "total", header: "Total", align: "right", cell: (row) => <Money amount={row.total} className="font-medium text-fg" /> },
  ];

  return (
    <ResponsiveTable
      rows={rows}
      columns={columns}
      rowKey={(row) => row.id}
      rowHref={(row) => `/account/orders/${row.id}`}
      caption="Your orders"
      empty={
        emptyPage ? (
          <EmptyState
            icon={<Package />}
            title="There are no orders on this page"
            description="You may have followed an old link."
            action={
              <PillLink href="/account/orders" variant="outline">
                Go to the first page
              </PillLink>
            }
          />
        ) : (
          <EmptyState icon={<Package />} title="You have not placed an order yet" description="When you do, it appears here with its progress and payments." action={<PillLink href="/shop">Browse the shop</PillLink>} />
        )
      }
    />
  );
}
