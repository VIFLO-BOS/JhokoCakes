import { CreditCard } from "lucide-react";
import { formatInstant } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { CustomerPayment } from "@/modules/account/queries";
import { EmptyState } from "@/components/data/empty-state";
import { Money } from "@/components/data/money";
import { ResponsiveTable, type TableColumn } from "@/components/data/responsive-table";
import { StatusBadge } from "@/components/data/status-badge";

const PURPOSE: Record<CustomerPayment["purpose"], string> = { FULL: "Payment", DEPOSIT: "Deposit", BALANCE: "Balance" };

function method(payment: CustomerPayment): string {
  if (payment.provider === "MANUAL") return "Paid in person";
  if (payment.provider === "NONE") return "Nothing to pay";
  if (payment.cardBrand && payment.cardLast4) return `${payment.cardBrand.charAt(0).toUpperCase()}${payment.cardBrand.slice(1)} card ending ${payment.cardLast4}`;
  if (payment.channel === "bank_transfer" || payment.channel === "bank") return payment.bank ? `Bank transfer (${payment.bank})` : "Bank transfer";
  if (payment.channel === "ussd") return "USSD";
  if (payment.channel === "card") return "Card";
  return "Online payment";
}

/** What was actually taken: the amount received once it succeeded, otherwise the amount asked for. */
function shownAmount(payment: CustomerPayment): number {
  return payment.status === "SUCCEEDED" || payment.status === "NEEDS_REVIEW" ? payment.amountReceived || payment.amount : payment.amount;
}

/** Payments on the customer's orders, with refunds against them. Each row opens its order. */
export function PaymentsTable({ rows }: { rows: CustomerPayment[] }) {
  const columns: TableColumn<CustomerPayment>[] = [
    {
      key: "payment",
      header: "Payment",
      primary: true,
      cell: (row) => (
        <span className="flex min-w-0 flex-col">
          <span className="font-medium break-anywhere">
            {PURPOSE[row.purpose]} for {row.orderNumber}
          </span>
          <span className="text-sm font-normal text-fg-60">{formatInstant(row.paidAt ?? row.createdAt)}</span>
        </span>
      ),
    },
    {
      key: "method",
      header: "Method",
      cell: (row) => (
        <span className="flex min-w-0 flex-col">
          <span className="text-fg-80">{method(row)}</span>
          <span className="text-sm break-anywhere text-fg-60">Ref. {row.reference}</span>
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => (
        <span className="flex min-w-0 flex-col items-end gap-1 md:items-start">
          <StatusBadge kind="payment" status={row.status} size="sm" />
          {row.status === "FAILED" && row.failureReason ? <span className="text-sm text-danger">{row.failureReason}</span> : null}
        </span>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      cell: (row) => (
        <span className="flex min-w-0 flex-col items-end">
          <Money amount={shownAmount(row)} className="font-medium text-fg" />
          {row.refunds.map((refund) => (
            <span key={refund.id} className="mt-1 flex flex-wrap items-center justify-end gap-x-2 gap-y-1 text-sm text-fg-80">
              Refund {formatMoney(refund.amount)} <StatusBadge kind="refund" status={refund.status} size="sm" />
            </span>
          ))}
        </span>
      ),
    },
  ];

  return (
    <ResponsiveTable
      rows={rows}
      columns={columns}
      rowKey={(row) => row.id}
      rowHref={(row) => `/account/orders/${row.orderId}`}
      caption="Your payments"
      empty={<EmptyState icon={<CreditCard />} title="No payments yet" description="Payments you make for your orders appear here, with any refunds." />}
    />
  );
}
