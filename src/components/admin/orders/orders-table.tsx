import { Package } from "lucide-react";
import { formatDateKey, formatInstant } from "@/lib/dates";
import { formatPhone } from "@/lib/phone";
import type { OrderListRow } from "@/modules/orders/types";
import { EmptyState } from "@/components/data/empty-state";
import { Money } from "@/components/data/money";
import { ResponsiveTable, type TableColumn } from "@/components/data/responsive-table";
import { StatusBadge } from "@/components/data/status-badge";

/** The staff order list: a table from 768px, cards below. Each row opens the order. */
export function OrdersTable({ rows, filtered }: { rows: OrderListRow[]; filtered: boolean }) {
  const columns: TableColumn<OrderListRow>[] = [
    {
      key: "order",
      header: "Order",
      primary: true,
      cell: (row) => (
        <span className="flex min-w-0 flex-col">
          <span className="font-semibold whitespace-nowrap">{row.orderNumber}</span>
          <span className="text-xs font-normal text-muted">{formatInstant(row.placedAt)}</span>
        </span>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      cell: (row) => (
        <span className="flex min-w-0 flex-col">
          <span className="break-anywhere text-espresso">{row.customerName}</span>
          <span className="text-xs whitespace-nowrap text-muted">{formatPhone(row.customerPhone)}</span>
        </span>
      ),
    },
    {
      key: "items",
      header: "Items",
      className: "max-w-64",
      cell: (row) => <span className="line-clamp-2 text-cocoa">{row.itemSummary}</span>,
    },
    {
      key: "scheduled",
      header: "Scheduled",
      cell: (row) => (
        <span className="flex min-w-0 flex-col md:whitespace-nowrap">
          <span>{formatDateKey(row.scheduledDate, "short")}</span>
          <span className="text-xs text-muted">
            {row.fulfilmentMethod === "DELIVERY" ? "Delivery" : "Pickup"}
            {row.slotLabel ? `, ${row.slotLabel}` : ""}
          </span>
        </span>
      ),
    },
    { key: "status", header: "Status", cell: (row) => <StatusBadge kind="order" status={row.status} size="sm" /> },
    { key: "payment", header: "Payment", cell: (row) => <StatusBadge kind="orderPayment" status={row.paymentStatus} size="sm" /> },
    { key: "total", header: "Total", align: "right", cell: (row) => <Money amount={row.total} className="font-semibold text-espresso" /> },
  ];

  return (
    <ResponsiveTable
      rows={rows}
      columns={columns}
      rowKey={(row) => row.id}
      rowHref={(row) => `/admin/orders/${row.id}`}
      caption="Orders"
      empty={
        <EmptyState
          icon={<Package />}
          title={filtered ? "No orders match these filters" : "No orders here yet"}
          description={filtered ? "Try another tab, clear the search, or widen the dates." : "New orders appear here as soon as they are placed."}
        />
      }
    />
  );
}
