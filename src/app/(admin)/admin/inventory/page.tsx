import type { Metadata } from "next";
import Link from "next/link";
import { can } from "@/server/auth/permissions";
import { requireStaff } from "@/server/auth/session";
import { hrefWith, readEnum, readPage, readParam, type SearchParams } from "@/modules/analytics";
import { INVENTORY_TRACKING, INVENTORY_VIEWS, countStockAlerts, listInventoryRows, type InventoryView } from "@/modules/catalog/staff-inventory";
import { PageHeader } from "@/components/data/page-header";
import { Pagination } from "@/components/data/pagination";
import { Alert } from "@/components/ui/alert";
import { LinkTabs } from "@/components/admin/catalog/shared";
import { InventoryFilters } from "@/components/admin/inventory/inventory-filters";
import { InventoryTable } from "@/components/admin/inventory/inventory-table";

export const metadata: Metadata = { title: "Inventory" };

const TAB_LABELS: Record<InventoryView, string> = { all: "All sizes", low: "Low stock", out: "Sold out" };

export default async function AdminInventoryPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await requireStaff("inventory:read", "/admin/inventory");
  const params = await searchParams;
  const view: InventoryView = readEnum(params, "stock", INVENTORY_VIEWS) ?? "all";
  const q = readParam(params, "q").slice(0, 80);
  // Low and sold out only ever list sizes that count stock, so the counting filter applies to the full list alone.
  const track = view === "all" ? readEnum(params, "track", INVENTORY_TRACKING) : undefined;
  const page = readPage(params);

  const [result, alerts] = await Promise.all([listInventoryRows({ view, tracking: track, query: q, page }), countStockAlerts()]);
  const canWrite = can(user, "inventory:write");
  const filtered = Boolean(q || track);
  const href = (next: { stock?: InventoryView; page?: number }) => {
    const stock = next.stock ?? view;
    return hrefWith("/admin/inventory", { stock: stock === "all" ? undefined : stock, q, track: stock === "all" ? track : undefined, page: next.page });
  };
  const counts: Partial<Record<InventoryView, number>> = { low: alerts.low, out: alerts.out };

  return (
    <div className="min-w-0">
      <PageHeader
        title="Inventory"
        description="Units on hand for every size of the products that count stock, such as bottled drinks. Made-to-order products are limited by notice and daily capacity instead, so they have no count."
      />

      <div className="grid min-w-0 gap-5">
        <LinkTabs label="Stock level" tabs={INVENTORY_VIEWS.map((value) => ({ href: href({ stock: value }), label: TAB_LABELS[value], active: value === view, count: counts[value] }))} />
        <InventoryFilters showTracking={view === "all"} />
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <p className="text-sm text-cocoa" aria-live="polite">
            {result.total === 0 ? "No sizes" : `${result.total.toLocaleString("en-NG")} ${result.total === 1 ? "size" : "sizes"}`}
            {view === "low" ? " at or below their alert level, lowest first" : view === "out" ? " with no units left" : ""}
            {filtered ? " matching your filters" : ""}
          </p>
          {filtered ? (
            <Link href={hrefWith("/admin/inventory", { stock: view === "all" ? undefined : view })} className="inline-flex min-h-11 items-center text-sm font-medium text-espresso underline underline-offset-4">
              Clear filters
            </Link>
          ) : null}
        </div>
        {canWrite ? null : <Alert tone="neutral">You can see stock levels but not change them. Managers and admins can update counts.</Alert>}
        <InventoryTable rows={result.items} canWrite={canWrite} canOpenProducts={can(user, "catalog:read")} empty={filtered ? "filtered" : view === "all" ? "none" : view} />
        <p className="text-sm text-muted">
          Low means an active size at or below its product&apos;s alert level; sold out sizes count as low too. Archived products are left out of low and sold out. Change a product&apos;s alert level, or
          whether it counts stock, under Availability in the product editor.
        </p>
        <Pagination page={result.page} pageCount={result.pageCount} makeHref={(next) => href({ page: next })} />
      </div>
    </div>
  );
}
