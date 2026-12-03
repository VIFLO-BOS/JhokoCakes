import type { Metadata } from "next";
import { requireStaff } from "@/server/auth/session";
import { hrefWith, orderStatusCounts, readDateKey, readEnum, readPage, readParam, type SearchParams } from "@/modules/analytics";
import { ORDER_SORTS, ORDER_STATUSES, ORDER_PAYMENT_STATUSES, label, listOrdersForStaff, type OrderStatusValue } from "@/modules/orders";
import { PageHeader } from "@/components/data/page-header";
import { Pagination } from "@/components/data/pagination";
import { LinkTabs } from "@/components/admin/catalog/shared";
import { OrderFilters } from "@/components/admin/orders/order-filters";
import { OrdersTable } from "@/components/admin/orders/orders-table";

export const metadata: Metadata = { title: "Orders" };

const TABS = ["active", ...ORDER_STATUSES, "all"] as const;
type Tab = (typeof TABS)[number];

export default async function AdminOrdersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireStaff("order:read", "/admin/orders");
  const params = await searchParams;
  const tab: Tab = readEnum(params, "status", TABS) ?? "active";
  const filters = {
    q: readParam(params, "q"),
    payment: readEnum(params, "payment", ORDER_PAYMENT_STATUSES),
    method: readEnum(params, "method", ["DELIVERY", "PICKUP"] as const),
    from: readDateKey(params, "from"),
    to: readDateKey(params, "to"),
    sort: readEnum(params, "sort", ORDER_SORTS),
  };
  const page = readPage(params);

  const [result, counts] = await Promise.all([
    listOrdersForStaff({ status: tab, query: filters.q, paymentStatus: filters.payment, method: filters.method, scheduledFrom: filters.from, scheduledTo: filters.to, sort: filters.sort, page }),
    orderStatusCounts(),
  ]);

  const base = { q: filters.q, payment: filters.payment, method: filters.method, from: filters.from, to: filters.to, sort: filters.sort };
  const activeCount = counts.CONFIRMED + counts.IN_PRODUCTION + counts.READY_FOR_PICKUP + counts.OUT_FOR_DELIVERY;
  const tabLabel = (value: Tab) => (value === "active" ? "Active" : value === "all" ? "All" : value === "EXPIRED" ? "Expired" : label(value as OrderStatusValue));
  const tabCount = (value: Tab) => (value === "active" ? activeCount : value === "all" ? undefined : value === "COMPLETED" || value === "CANCELLED" || value === "EXPIRED" ? undefined : counts[value]);
  const filtered = Boolean(filters.q || filters.payment || filters.method || filters.from || filters.to);

  return (
    <div className="min-w-0">
      <PageHeader title="Orders" description="Every order placed online, from a quotation, or by staff. Active means confirmed and not yet completed." />

      <div className="grid min-w-0 gap-5">
        <LinkTabs label="Order status" tabs={TABS.map((value) => ({ href: hrefWith("/admin/orders", { ...base, status: value === "active" ? undefined : value }), label: tabLabel(value), active: value === tab, count: tabCount(value) }))} />
        <OrderFilters />
        <p className="text-sm text-muted" aria-live="polite">
          {result.total === 0 ? "No orders" : `${result.total.toLocaleString("en-NG")} ${result.total === 1 ? "order" : "orders"}`}
          {tab === "all" ? "" : ` · ${tabLabel(tab).toLowerCase()}`}
        </p>
        <OrdersTable rows={result.items} filtered={filtered || tab !== "active"} />
        <Pagination page={result.page} pageCount={result.pageCount} makeHref={(next) => hrefWith("/admin/orders", { ...base, status: tab === "active" ? undefined : tab, page: next })} />
      </div>
    </div>
  );
}
