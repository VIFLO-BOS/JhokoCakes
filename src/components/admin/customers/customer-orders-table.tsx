import { Package } from "lucide-react";
import { formatDateKey, formatInstant } from "@/lib/dates";
import { pluralise } from "@/lib/utils";
import type { CustomerOrderRow } from "@/modules/customers/staff";
import { EmptyState } from "@/components/data/empty-state";
import { Money } from "@/components/data/money";
import { ResponsiveTable, type TableColumn } from "@/components/data/responsive-table";
import { StatusBadge } from "@/components/data/status-badge";

/** A customer's orders on their staff page. Each row opens the order. */
export function CustomerOrdersTable({ rows }: { rows: CustomerOrderRow[] }) {
  const columns: TableColumn<CustomerOrderRow>[] = [
    {
      key: "order",
      header: "Order",
      primary: true,
      cell: (row) => (
        <span className="flex min-w-0 flex-col">
          <span className="font-semibold whitespace-nowrap">{row.orderNumber}</span>
          <span className="text-xs font-normal text-muted">Placed {formatInstant(row.placedAt, "date")}</span>
        </span>
      ),
    },
    {
      key: "for",
      header: "For",
      cell: (row) => (
        <span className="flex min-w-0 flex-col md:whitespace-nowrap">
          <span>{formatDateKey(row.scheduledDate, "short")}</span>
          <span className="text-xs text-muted">
            {row.fulfilmentMethod === "DELIVERY" ? "Delivery" : "Pickup"}, {pluralise(row.itemCount, "item")}
          </span>
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      // Order and payment status share a column so the table fits beside the side panels.
      cell: (row) => (
        <span className="inline-flex flex-col items-end gap-1 md:items-start">
          <StatusBadge kind="order" status={row.status} size="sm" />
          <StatusBadge kind="orderPayment" status={row.paymentStatus} size="sm" />
        </span>
      ),
    },
    { key: "total", header: "Total", align: "right", cell: (row) => <Money amount={row.total} className="font-semibold text-espresso" /> },
  ];

  return (
    <ResponsiveTable
      rows={rows}
      columns={columns}
      rowKey={(row) => row.id}
      rowHref={(row) => `/admin/orders/${row.id}`}
      caption="Orders placed with this account"
      empty={<EmptyState icon={<Package />} title="No orders yet" description="Orders this customer places while signed in appear here." />}
    />
  );
}
