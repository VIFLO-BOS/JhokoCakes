import Link from "next/link";
import { CreditCard } from "lucide-react";
import { formatInstant } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { PaymentListRow } from "@/modules/payments/queries";
import { EmptyState } from "@/components/data/empty-state";
import { Money } from "@/components/data/money";
import { ResponsiveTable, type TableColumn } from "@/components/data/responsive-table";
import { StatusBadge } from "@/components/data/status-badge";
import { PROVIDER_LABELS, PURPOSE_LABELS } from "@/components/admin/payments/labels";
import { MANUAL_METHOD_LABELS } from "@/components/admin/payments/schemas";

function method(row: PaymentListRow): string {
  if (row.provider === "MANUAL") return row.channel ? (MANUAL_METHOD_LABELS[row.channel as keyof typeof MANUAL_METHOD_LABELS] ?? row.channel) : PROVIDER_LABELS.MANUAL;
  if (row.provider === "NONE") return PROVIDER_LABELS.NONE;
  return row.channel ? `Paystack, ${row.channel.replace(/_/g, " ")}` : "Paystack";
}

/** The staff payment list: a table from 768px, cards below. Each row opens the payment; the order has its own link. */
export function PaymentsTable({ rows, filtered, attention }: { rows: PaymentListRow[]; filtered: boolean; attention: boolean }) {
  const columns: TableColumn<PaymentListRow>[] = [
    {
      key: "payment",
      header: "Payment",
      primary: true,
      cell: (row) => (
        <span className="flex min-w-0 flex-col">
          <span className="font-semibold break-anywhere">{row.reference}</span>
          <span className="text-xs font-normal text-muted">
            {row.paidAt ? `Paid ${formatInstant(row.paidAt)}` : `Started ${formatInstant(row.createdAt)}`}
          </span>
        </span>
      ),
    },
    {
      key: "order",
      header: "Order",
      cell: (row) => (
        <span className="flex min-w-0 flex-col md:items-start">
          <Link href={`/admin/orders/${row.orderId}`} className="inline-flex min-h-11 items-center font-medium whitespace-nowrap text-espresso underline decoration-line-strong underline-offset-4 hover:decoration-espresso md:min-h-0">
            {row.orderNumber}
          </Link>
          <span className="text-xs break-anywhere text-muted">{row.customerName}</span>
        </span>
      ),
    },
    {
      key: "method",
      header: "Method",
      cell: (row) => (
        <span className="flex min-w-0 flex-col">
          <span className="text-espresso">{method(row)}</span>
          <span className="text-xs text-muted">{PURPOSE_LABELS[row.purpose]}</span>
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => (
        <span className="flex min-w-0 flex-col gap-1 md:items-start">
          <StatusBadge kind="payment" status={row.status} size="sm" className="ml-auto md:ml-0" />
          {row.refundDue > 0 ? <span className="text-xs text-warning">{formatMoney(row.refundDue)} to give back</span> : null}
        </span>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      cell: (row) =>
        row.amountReceived > 0 ? (
          <span className="flex min-w-0 flex-col items-end">
            <Money amount={row.amountReceived} className="font-semibold text-espresso" />
            {row.amountReceived !== row.amount ? <span className="text-xs whitespace-nowrap text-muted">of {formatMoney(row.amount)} asked</span> : null}
          </span>
        ) : (
          <span className="flex min-w-0 flex-col items-end">
            <Money amount={row.amount} className="text-cocoa" />
            <span className="text-xs text-muted">asked</span>
          </span>
        ),
    },
    {
      key: "refunded",
      header: "Refunded",
      align: "right",
      cell: (row) => (row.amountRefunded > 0 ? <Money amount={row.amountRefunded} className="text-espresso" /> : <span className="text-muted">None</span>),
    },
  ];

  return (
    <ResponsiveTable
      rows={rows}
      columns={columns}
      rowKey={(row) => row.id}
      rowHref={(row) => `/admin/payments/${row.id}`}
      caption="Payments"
      empty={
        <EmptyState
          icon={<CreditCard />}
          title={attention && !filtered ? "Nothing needs attention" : filtered ? "No payments match these filters" : "No payments yet"}
          description={
            attention && !filtered
              ? "No payment is held for review and none has money to give back."
              : filtered
                ? "Clear the search, choose another status, or widen the dates."
                : "Payments appear here as soon as a customer starts paying for an order."
          }
        />
      }
    />
  );
}
