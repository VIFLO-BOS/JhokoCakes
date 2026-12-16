import { Users } from "lucide-react";
import { formatInstant } from "@/lib/dates";
import { formatPhone } from "@/lib/phone";
import type { CustomerListRow } from "@/modules/customers/staff";
import { EmptyState } from "@/components/data/empty-state";
import { Money } from "@/components/data/money";
import { ResponsiveTable, type TableColumn } from "@/components/data/responsive-table";
import { Badge } from "@/components/ui/badge";

/** The staff customer list: a table from 768px, cards below. Each row opens the customer. */
export function CustomersTable({ rows, searched }: { rows: CustomerListRow[]; searched: boolean }) {
  const columns: TableColumn<CustomerListRow>[] = [
    {
      key: "customer",
      header: "Customer",
      primary: true,
      cell: (row) => (
        <span className="flex min-w-0 flex-col">
          <span className="font-semibold break-anywhere">{row.name}</span>
          <span className="text-xs font-normal break-anywhere text-muted">{row.email}</span>
        </span>
      ),
    },
    {
      key: "phone",
      header: "Phone",
      cell: (row) => (row.phone ? <span className="whitespace-nowrap text-espresso">{formatPhone(row.phone)}</span> : <span className="text-muted">Not given</span>),
    },
    {
      key: "account",
      header: "Account",
      cell: (row) => (
        <span className="inline-flex flex-wrap justify-end gap-1 md:justify-start">
          {row.emailVerified ? (
            <Badge tone="success" size="sm">
              Email confirmed
            </Badge>
          ) : (
            <Badge tone="warning" size="sm">
              Not confirmed
            </Badge>
          )}
          {row.banned ? (
            <Badge tone="danger" size="sm">
              Blocked
            </Badge>
          ) : null}
        </span>
      ),
    },
    { key: "orders", header: "Paid orders", align: "right", cell: (row) => <span className="text-espresso tabular-nums">{row.paidOrders.toLocaleString("en-NG")}</span> },
    { key: "spent", header: "Spent", align: "right", cell: (row) => <Money amount={row.spent} className="font-semibold text-espresso" /> },
    {
      key: "last",
      header: "Last order",
      cell: (row) => (row.lastOrderAt ? <span className="whitespace-nowrap text-espresso">{formatInstant(row.lastOrderAt, "date")}</span> : <span className="text-muted">Never</span>),
    },
    { key: "joined", header: "Joined", cell: (row) => <span className="whitespace-nowrap text-cocoa">{formatInstant(row.joinedAt, "date")}</span> },
  ];

  return (
    <ResponsiveTable
      rows={rows}
      columns={columns}
      rowKey={(row) => row.id}
      rowHref={(row) => `/admin/customers/${row.id}`}
      caption="Customers"
      empty={
        <EmptyState
          icon={<Users />}
          title={searched ? "No customers match this search" : "No customer accounts yet"}
          description={searched ? "Check the spelling, or search by part of the email address or phone number." : "Customers appear here when they create an account. Guest orders have no account."}
        />
      }
    />
  );
}
