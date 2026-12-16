import { CakeSlice } from "lucide-react";
import { daysBetween, formatDateKey, formatInstant } from "@/lib/dates";
import { CAKE_TYPE_LABELS, EVENT_TYPE_LABELS } from "@/modules/custom-orders/types";
import type { InquiryListRow } from "@/modules/custom-orders";
import { formatBudget } from "@/components/custom-orders/format";
import { EmptyState } from "@/components/data/empty-state";
import { ResponsiveTable, type TableColumn } from "@/components/data/responsive-table";
import { StatusBadge } from "@/components/data/status-badge";

/** "Today", "Tomorrow", "In 12 days", "3 days ago". */
function daysAway(today: string, eventDate: string): string {
  const days = daysBetween(today, eventDate);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  return days > 0 ? `In ${days} days` : `${-days} days ago`;
}

export interface InquiriesTableProps {
  rows: readonly InquiryListRow[];
  /** "YYYY-MM-DD" in Lagos, for how far away each event is. */
  today: string;
  viewerId: string;
  filtered: boolean;
}

/** The staff list of custom requests: a table from 768px, cards below. Each row opens the request. */
export function InquiriesTable({ rows, today, viewerId, filtered }: InquiriesTableProps) {
  const columns: TableColumn<InquiryListRow>[] = [
    {
      key: "request",
      header: "Request",
      primary: true,
      cell: (row) => (
        <span className="flex min-w-0 flex-col">
          <span className="font-semibold break-anywhere md:whitespace-nowrap">{row.reference}</span>
          <span className="text-xs font-normal text-muted">Received {formatInstant(row.createdAt, "date")}</span>
        </span>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      className: "max-w-56",
      cell: (row) => (
        <span className="flex min-w-0 flex-col">
          <span className="break-anywhere text-espresso">{row.contact.name}</span>
          <span className="text-xs break-anywhere text-muted">{row.contact.email}</span>
        </span>
      ),
    },
    {
      key: "occasion",
      header: "Occasion",
      className: "max-w-52",
      cell: (row) => (
        <span className="flex min-w-0 flex-col">
          <span className="text-espresso">{EVENT_TYPE_LABELS[row.eventType]}</span>
          <span className="text-xs text-muted">{CAKE_TYPE_LABELS[row.cakeType]}</span>
        </span>
      ),
    },
    {
      key: "event",
      header: "Event date",
      cell: (row) => {
        const days = daysBetween(today, row.eventDate);
        return (
          <span className="flex min-w-0 flex-col md:whitespace-nowrap">
            <span className="text-espresso">{formatDateKey(row.eventDate, "medium")}</span>
            <span className={days < 0 ? "text-xs text-muted" : days <= 7 ? "text-xs font-medium text-warning" : "text-xs text-muted"}>
              {daysAway(today, row.eventDate)} · {row.fulfilmentMethod === "DELIVERY" ? "Delivery" : "Pickup"}
            </span>
          </span>
        );
      },
    },
    {
      key: "budget",
      header: "Budget",
      cell: (row) => {
        const budget = formatBudget(row.budgetMin, row.budgetMax);
        return budget ? <span className="price-figures text-espresso">{budget}</span> : <span className="text-muted">Not given</span>;
      },
    },
    {
      key: "assignee",
      header: "Assigned to",
      cell: (row) =>
        row.assignedToId ? (
          <span className="break-anywhere text-espresso">{row.assignedToId === viewerId ? "You" : (row.assignedToName ?? "Staff member")}</span>
        ) : (
          <span className="text-muted">Nobody yet</span>
        ),
    },
    { key: "status", header: "Status", cell: (row) => <StatusBadge kind="inquiry" status={row.status} size="sm" /> },
  ];

  return (
    <ResponsiveTable
      rows={rows}
      columns={columns}
      rowKey={(row) => row.id}
      rowHref={(row) => `/admin/custom-orders/${row.id}`}
      caption="Custom cake requests"
      empty={
        <EmptyState
          icon={<CakeSlice />}
          title={filtered ? "No requests match" : "No custom requests yet"}
          description={filtered ? "Try another tab, another assignee, or clear the search." : "Requests sent through the Custom Order Studio appear here as soon as they arrive."}
        />
      }
    />
  );
}
