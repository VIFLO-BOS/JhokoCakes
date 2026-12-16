import { MailPlus } from "lucide-react";
import { formatInstant } from "@/lib/dates";
import { humanise } from "@/lib/utils";
import type { SubscriberRow } from "@/modules/content/staff-queries";
import { EmptyState } from "@/components/data/empty-state";
import { ResponsiveTable, type TableColumn } from "@/components/data/responsive-table";
import { Badge } from "@/components/ui/badge";

/** The newsletter list, read only: people join from the site and leave by the link in every email. */
export function SubscribersTable({ rows, filtered }: { rows: readonly SubscriberRow[]; filtered: boolean }) {
  const columns: TableColumn<SubscriberRow>[] = [
    { key: "email", header: "Email", primary: true, cell: (row) => <span className="break-anywhere">{row.email}</span> },
    {
      key: "status",
      header: "Status",
      cell: (row) =>
        row.status === "subscribed" ? (
          <Badge tone="success" size="sm">
            Subscribed
          </Badge>
        ) : (
          <Badge tone="neutral" size="sm">
            Unsubscribed
          </Badge>
        ),
    },
    { key: "source", header: "Signed up from", cell: (row) => <span className="text-cocoa">{row.source ? humanise(row.source) : "Not recorded"}</span> },
    { key: "joined", header: "Joined", cell: (row) => <span className="whitespace-nowrap text-cocoa">{formatInstant(row.createdAt, "date")}</span> },
    {
      key: "changed",
      header: "Last change",
      cell: (row) => <span className="whitespace-nowrap text-cocoa">{row.updatedAt ? formatInstant(row.updatedAt, "date") : formatInstant(row.createdAt, "date")}</span>,
    },
  ];

  return (
    <ResponsiveTable
      rows={rows}
      columns={columns}
      rowKey={(row) => row.id}
      caption="Newsletter subscribers"
      empty={
        <EmptyState
          icon={<MailPlus />}
          title={filtered ? "No subscribers match" : "No subscribers yet"}
          description={filtered ? "Try the other status or clear the search." : "People who sign up for news on the site appear here."}
        />
      }
    />
  );
}
