import { CakeSlice } from "lucide-react";
import { formatInstant } from "@/lib/dates";
import type { CustomerInquiryRow } from "@/modules/custom-orders";
import { CAKE_TYPE_LABELS, EVENT_TYPE_LABELS } from "@/modules/custom-orders/types";
import { formatEventDate } from "@/components/custom-orders/format";
import { EmptyState } from "@/components/data/empty-state";
import { ResponsiveTable, type TableColumn } from "@/components/data/responsive-table";
import { StatusBadge } from "@/components/data/status-badge";
import { PillLink } from "@/components/noir/pill-button";

/** The customer's custom cake requests: a table from 768px, hairline cards below. Each row opens the request. */
export function RequestsTable({ rows }: { rows: CustomerInquiryRow[] }) {
  const columns: TableColumn<CustomerInquiryRow>[] = [
    {
      key: "request",
      header: "Request",
      primary: true,
      cell: (row) => (
        <span className="flex min-w-0 flex-col">
          <span className="font-medium break-anywhere">{row.reference}</span>
          <span className="text-sm font-normal text-fg-60">Sent {formatInstant(row.createdAt, "date")}</span>
        </span>
      ),
    },
    { key: "event", header: "Occasion", cell: (row) => <span className="text-fg">{EVENT_TYPE_LABELS[row.eventType]}</span> },
    { key: "date", header: "Event date", cell: (row) => <span className="text-fg-80 md:whitespace-nowrap">{formatEventDate(row.eventDate, "", "medium")}</span> },
    { key: "cake", header: "Cake", cell: (row) => <span className="text-fg-80">{CAKE_TYPE_LABELS[row.cakeType]}</span> },
    { key: "status", header: "Status", cell: (row) => <StatusBadge kind="inquiry" status={row.status} size="sm" /> },
  ];

  return (
    <ResponsiveTable
      rows={rows}
      columns={columns}
      rowKey={(row) => row.id}
      rowHref={(row) => `/account/custom-orders/${row.id}`}
      caption="Your custom cake requests"
      empty={
        <EmptyState
          icon={<CakeSlice />}
          title="No custom requests yet"
          description="Tell us about the cake you want for a wedding, birthday or other event, and we will send you a quotation."
          action={<PillLink href="/custom-order">Start a request</PillLink>}
        />
      }
    />
  );
}
