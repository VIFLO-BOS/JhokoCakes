import { Bike, Store } from "lucide-react";
import Link from "next/link";
import { formatDateKey } from "@/lib/dates";
import type { OrderListRow } from "@/modules/orders/types";
import { StatusBadge } from "@/components/data/status-badge";

export interface UpcomingDay {
  /** "Today", "Tomorrow" */
  title: string;
  dateKey: string;
  rows: OrderListRow[];
  /** All matching orders, which may be more than `rows` shows. */
  total: number;
  /** The order list filtered to this day. */
  href: string;
}

/** Orders due today and tomorrow, soonest first, each opening the order. */
export function UpcomingOrders({ days }: { days: UpcomingDay[] }) {
  return (
    <div className="grid min-w-0 gap-6 xl:grid-cols-2">
      {days.map((day) => (
        <section key={day.dateKey} aria-labelledby={`upcoming-${day.dateKey}`} className="min-w-0">
          <div className="mb-2 flex min-w-0 flex-wrap items-baseline justify-between gap-x-3">
            <h3 id={`upcoming-${day.dateKey}`} className="font-semibold text-espresso">
              {day.title} <span className="font-normal text-muted">· {formatDateKey(day.dateKey, "short")}</span>
            </h3>
            <Link href={day.href} className="inline-flex min-h-11 items-center text-sm font-medium text-cocoa underline decoration-line-strong underline-offset-4 hover:text-espresso">
              {day.total === 0 ? "Open orders" : day.total === 1 ? "1 order" : `All ${day.total} orders`}
            </Link>
          </div>
          {day.rows.length === 0 ? (
            <p className="rounded-control border border-dashed border-line-strong px-3.5 py-4 text-sm text-muted">Nothing scheduled.</p>
          ) : (
            <ul className="grid min-w-0 gap-2">
              {day.rows.map((row) => (
                <li key={row.id} className="relative min-w-0 rounded-control border border-line bg-white p-3 transition-colors duration-150 ease-brand hover:border-line-strong">
                  <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-3 gap-y-1">
                    <Link href={`/admin/orders/${row.id}`} className="min-w-0 font-semibold break-anywhere text-espresso after:absolute after:inset-0 after:rounded-control">
                      {row.orderNumber}
                    </Link>
                    <span className="flex flex-wrap gap-1">
                      <StatusBadge kind="order" status={row.status} size="sm" />
                      {row.paymentStatus !== "PAID" ? <StatusBadge kind="orderPayment" status={row.paymentStatus} size="sm" /> : null}
                    </span>
                  </div>
                  <p className="mt-1 flex min-w-0 items-center gap-1.5 text-sm text-cocoa">
                    {row.fulfilmentMethod === "DELIVERY" ? <Bike aria-hidden="true" className="size-4 shrink-0" /> : <Store aria-hidden="true" className="size-4 shrink-0" />}
                    <span className="min-w-0 break-anywhere">
                      {row.fulfilmentMethod === "DELIVERY" ? "Delivery" : "Pickup"}, {row.slotLabel ?? "no set time"}
                    </span>
                  </p>
                  <p className="mt-0.5 text-sm break-anywhere text-espresso">{row.customerName}</p>
                  <p className="mt-0.5 line-clamp-2 text-sm text-muted">{row.itemSummary}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
