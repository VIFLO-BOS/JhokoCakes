import { BadgePercent } from "lucide-react";
import Link from "next/link";
import type { CouponRecord, CouponState } from "@/modules/promotions/types";
import { EmptyState } from "@/components/data/empty-state";
import { Money } from "@/components/data/money";
import { ResponsiveTable, type TableColumn } from "@/components/data/responsive-table";
import { StatusBadge } from "@/components/data/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { CouponActions } from "@/components/admin/promotions/coupon-actions";
import { discountLabel, scopeLabel, usesLabel, validityLines } from "@/components/admin/promotions/coupon-format";

export type CouponListRow = CouponRecord & { state: CouponState };

/** The coupon list: a table from 768px, cards below. Each row opens the coupon. */
export function CouponsTable({ rows, filtered }: { rows: CouponListRow[]; filtered: boolean }) {
  const columns: TableColumn<CouponListRow>[] = [
    {
      key: "code",
      header: "Code",
      primary: true,
      cell: (row) => (
        <span className="flex min-w-0 flex-col">
          <span className="font-semibold tracking-wide break-anywhere">{row.code}</span>
          {row.description ? <span className="line-clamp-2 text-xs font-normal text-muted md:max-w-56">{row.description}</span> : null}
          {row.campaign ? <span className="text-xs font-normal break-anywhere text-cocoa">{row.campaign}</span> : null}
        </span>
      ),
    },
    {
      key: "discount",
      header: "Discount",
      className: "min-w-44",
      cell: (row) => (
        <span className="inline-flex min-w-0 flex-col items-end md:items-start">
          <span className="text-espresso">{discountLabel(row)}</span>
          {row.minSubtotal > 0 ? (
            <span className="text-xs text-muted">
              Spend <Money amount={row.minSubtotal} /> or more
            </span>
          ) : null}
          <span className="text-xs text-muted">{scopeLabel(row)}</span>
        </span>
      ),
    },
    {
      key: "dates",
      header: "Valid",
      className: "min-w-48",
      cell: (row) => {
        const { from, to } = validityLines(row);
        return (
          <span className="inline-flex min-w-0 flex-col items-end text-cocoa md:items-start">
            <span>{from}</span>
            <span>{to}</span>
          </span>
        );
      },
    },
    {
      key: "uses",
      header: "Uses",
      className: "min-w-36",
      cell: (row) => (
        <span className="inline-flex min-w-0 flex-col items-end md:items-start">
          <span className="text-espresso tabular-nums">{usesLabel(row)}</span>
          {row.perCustomerLimit !== null ? <span className="text-xs text-muted">{row.perCustomerLimit} per customer</span> : null}
        </span>
      ),
    },
    { key: "state", header: "State", cell: (row) => <StatusBadge kind="coupon" status={row.state} size="sm" /> },
    { key: "actions", header: "On / off", align: "right", cell: (row) => <CouponActions id={row.id} code={row.code} isActive={row.isActive} usedCount={row.usedCount} /> },
  ];

  return (
    <ResponsiveTable
      rows={rows}
      columns={columns}
      rowKey={(row) => row.id}
      rowHref={(row) => `/admin/promotions/${row.id}`}
      caption="Coupons"
      empty={
        filtered ? (
          <EmptyState icon={<BadgePercent />} title="No coupons match" description="Try another tab or clear the search." />
        ) : (
          <EmptyState
            icon={<BadgePercent />}
            title="No coupons yet"
            description="Create a promo code for a percentage off, a fixed amount off or free delivery. Customers enter it in their cart."
            action={
              <Link href="/admin/promotions/new" className={buttonVariants()}>
                New coupon
              </Link>
            }
          />
        )
      }
    />
  );
}
