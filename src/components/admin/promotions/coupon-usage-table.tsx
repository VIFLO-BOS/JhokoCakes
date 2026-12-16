import { ReceiptText } from "lucide-react";
import Link from "next/link";
import { formatInstant } from "@/lib/dates";
import type { CouponUsage } from "@/modules/promotions";
import { EmptyState } from "@/components/data/empty-state";
import { Money } from "@/components/data/money";
import { ResponsiveTable, type TableColumn } from "@/components/data/responsive-table";
import { Badge } from "@/components/ui/badge";
import { REDEMPTION_LABELS } from "@/components/admin/promotions/coupon-format";

/** Each order the coupon was applied to, newest first. Order numbers open the order when staff may read orders. */
export function CouponUsageTable({ rows, canOpenOrders }: { rows: CouponUsage[]; canOpenOrders: boolean }) {
  const columns: TableColumn<CouponUsage>[] = [
    {
      key: "order",
      header: "Order",
      primary: true,
      cell: (row) =>
        canOpenOrders ? (
          <Link href={`/admin/orders/${row.orderId}`} className="font-semibold whitespace-nowrap text-espresso underline decoration-line-strong underline-offset-4 hover:decoration-espresso">
            {row.orderNumber}
          </Link>
        ) : (
          <span className="font-semibold whitespace-nowrap">{row.orderNumber}</span>
        ),
    },
    { key: "customer", header: "Customer email", cell: (row) => <span className="break-anywhere text-cocoa">{row.email}</span> },
    { key: "amount", header: "Discount given", align: "right", cell: (row) => <Money amount={row.amount} className="text-espresso" /> },
    {
      key: "status",
      header: "Status",
      cell: (row) => {
        const status = REDEMPTION_LABELS[row.status] ?? { label: row.status, tone: "neutral" as const };
        return (
          <Badge size="sm" tone={status.tone} className="whitespace-normal">
            {status.label}
          </Badge>
        );
      },
    },
    { key: "date", header: "Applied", cell: (row) => <span className="whitespace-nowrap text-cocoa">{formatInstant(row.createdAt)}</span> },
  ];

  return (
    <ResponsiveTable
      rows={rows}
      columns={columns}
      rowKey={(row) => row.orderId}
      caption="Orders that used this coupon"
      empty={<EmptyState icon={<ReceiptText />} title="Not used yet" description="Each order placed with this code appears here, with the discount it received." />}
    />
  );
}
