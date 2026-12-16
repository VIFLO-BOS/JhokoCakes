import { Boxes } from "lucide-react";
import Link from "next/link";
import type { InventoryRow } from "@/modules/catalog/staff-inventory";
import { MediaImg } from "@/components/brand/media-image";
import { EmptyState } from "@/components/data/empty-state";
import { ResponsiveTable, type TableColumn } from "@/components/data/responsive-table";
import { StatusBadge } from "@/components/data/status-badge";
import { SampleBadge } from "@/components/admin/catalog/shared";
import { StockCell } from "@/components/admin/inventory/stock-cell";

const UNTRACKED: Record<Exclude<InventoryRow["mode"], "stocked">, string> = {
  made_to_order: "Made to order",
  unavailable: "Not for sale",
};

export interface InventoryTableProps {
  rows: InventoryRow[];
  canWrite: boolean;
  /** Link product names to the product editor. */
  canOpenProducts: boolean;
  /** What the empty state should say. */
  empty: "low" | "out" | "filtered" | "none";
}

const EMPTY: Record<InventoryTableProps["empty"], { title: string; description: string }> = {
  low: { title: "Nothing is running low", description: "Every size that counts stock is above its product's alert level." },
  out: { title: "Nothing is sold out", description: "Every active size that counts stock has units left." },
  filtered: { title: "No sizes match", description: "Try a different search, or clear the filters to see everything." },
  none: { title: "No products yet", description: "Sizes appear here once products are added in the product editor." },
};

/** One row per size or pack: its product, the alert level, and units on hand (editable for managers). */
export function InventoryTable({ rows, canWrite, canOpenProducts, empty }: InventoryTableProps) {
  const columns: TableColumn<InventoryRow>[] = [
    {
      key: "product",
      header: "Product",
      primary: true,
      cell: (row) => (
        <span className="flex min-w-0 items-center gap-3 text-left">
          <span className="relative size-11 shrink-0 overflow-hidden rounded-control border border-line bg-blush">
            {row.image ? <MediaImg image={row.image} sizes="44px" fill alt="" /> : null}
          </span>
          <span className="min-w-0">
            {canOpenProducts ? (
              <Link href={`/admin/products/${row.productId}`} className="font-medium break-anywhere text-espresso underline decoration-line-strong underline-offset-4 hover:decoration-espresso md:min-w-36">
                {row.productName}
              </Link>
            ) : (
              <span className="block font-medium break-anywhere text-espresso md:min-w-36">{row.productName}</span>
            )}
            <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs font-normal text-muted">
              <span className="break-anywhere">{row.categoryName}</span>
              {row.productStatus === "published" ? null : <StatusBadge kind="product" status={row.productStatus} size="sm" />}
              {row.isSample ? <SampleBadge /> : null}
            </span>
          </span>
        </span>
      ),
    },
    {
      key: "size",
      header: "Size",
      cell: (row) => (
        <span className="inline-flex min-w-0 flex-col items-end md:items-start">
          <span className="break-anywhere text-espresso">{row.variantLabel}</span>
          {row.sku ? <span className="text-xs break-anywhere text-muted">SKU {row.sku}</span> : null}
          {row.isActive ? null : <span className="text-xs text-muted">Switched off</span>}
        </span>
      ),
    },
    {
      key: "threshold",
      header: "Alert at",
      cell: (row) =>
        row.mode === "stocked" ? (
          <span className="whitespace-nowrap text-cocoa tabular-nums">{row.threshold.toLocaleString("en-NG")} or fewer</span>
        ) : (
          <span className="text-muted">No alert</span>
        ),
    },
    {
      key: "stock",
      header: "Units on hand",
      className: "w-56",
      cell: (row) =>
        row.mode === "stocked" ? (
          <StockCell
            productId={row.productId}
            productName={row.productName}
            variantId={row.variantId}
            variantLabel={row.variantLabel}
            stock={row.stock}
            threshold={row.threshold}
            isActive={row.isActive}
            canWrite={canWrite}
          />
        ) : (
          <span className="inline-flex flex-col items-end md:items-start">
            <span className="font-medium text-cocoa">Not tracked</span>
            <span className="text-xs text-muted">{UNTRACKED[row.mode]}</span>
          </span>
        ),
    },
  ];

  return (
    <ResponsiveTable
      rows={rows}
      columns={columns}
      rowKey={(row) => `${row.productId}:${row.variantId}`}
      caption="Stock for each size"
      empty={<EmptyState icon={<Boxes />} title={EMPTY[empty].title} description={EMPTY[empty].description} />}
    />
  );
}
