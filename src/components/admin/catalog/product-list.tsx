"use client";

import { Archive, Copy, ExternalLink, EyeOff, MoreHorizontal, PackageOpen, Pencil, RotateCcw, Send, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useOptimistic, useState } from "react";
import { formatInstant } from "@/lib/dates";
import { cn, pluralise } from "@/lib/utils";
import type { AdminProductRow } from "@/modules/catalog";
import { PRODUCT_TYPE_LABELS, type Product, type ProductStatus } from "@/modules/catalog/types";
import { deleteProductAction, duplicateProductAction, setProductBadgesAction, setProductStatusAction, setVariantStockAction } from "@/modules/catalog/admin-actions";
import { MediaImg } from "@/components/brand/media-image";
import { EmptyState } from "@/components/data/empty-state";
import { FilterSelect, type FilterOption } from "@/components/data/filter-select";
import { Money } from "@/components/data/money";
import { ResponsiveTable, type TableColumn } from "@/components/data/responsive-table";
import { SearchInput } from "@/components/data/search-input";
import { StatusBadge } from "@/components/data/status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { toast } from "@/components/ui/toaster";
import { ConfirmAction, SampleBadge, useAction } from "@/components/admin/catalog/shared";

const STATUS_OPTIONS: FilterOption[] = [
  { value: "draft", label: "Draft" },
  { value: "published", label: "Published" },
  { value: "archived", label: "Archived" },
];

const STOCK_OPTIONS: FilterOption[] = [
  { value: "low", label: "Low stock" },
  { value: "out", label: "Out of stock" },
];

const BADGES = [
  { key: "bestseller", label: "Bestseller" },
  { key: "isNew", label: "New" },
  { key: "featured", label: "Featured" },
] as const;

type BadgeKey = (typeof BADGES)[number]["key"];

export interface ProductListProps {
  rows: AdminProductRow[];
  total: number;
  page: number;
  pageCount: number;
  filtered: boolean;
  canWrite: boolean;
  /** Setting units on hand is inventory work (inventory:write), separate from editing the catalogue. */
  canEditStock: boolean;
  categories: FilterOption[];
}

export function ProductList({ rows, total, filtered, canWrite, canEditStock, categories }: ProductListProps) {
  const columns: TableColumn<AdminProductRow>[] = [
    { key: "name", header: "Product", primary: true, cell: (row) => <ProductCell row={row} /> },
    { key: "category", header: "Category", cell: (row) => row.categoryName },
    {
      key: "price",
      header: "Price",
      cell: (row) =>
        row.minPrice === row.maxPrice ? (
          <Money amount={row.minPrice} />
        ) : (
          <span className="inline-flex flex-wrap justify-end gap-x-1 md:justify-start">
            <Money amount={row.minPrice} />
            <span aria-hidden="true">–</span>
            <span className="sr-only">to</span>
            <Money amount={row.maxPrice} />
          </span>
        ),
    },
    { key: "status", header: "Status", cell: (row) => <StatusBadge kind="product" status={row.status} size="sm" /> },
    { key: "stock", header: "Stock", cell: (row) => <StockCell row={row} canWrite={canEditStock} /> },
    { key: "badges", header: "Badges", cell: (row) => <BadgeToggles row={row} canWrite={canWrite} /> },
    { key: "updated", header: "Updated", cell: (row) => <span className="whitespace-nowrap text-cocoa">{formatInstant(row.updatedAt, "date")}</span> },
    ...(canWrite ? [{ key: "actions", header: "Actions", align: "right" as const, cell: (row: AdminProductRow) => <RowActions row={row} /> }] : []),
  ];

  return (
    <div className="grid min-w-0 gap-5">
      <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))] lg:items-end">
        <div className="flex min-w-0 flex-col gap-1.5 sm:col-span-2 lg:col-span-1">
          <span className="text-sm font-medium text-espresso" aria-hidden="true">
            Search
          </span>
          <SearchInput placeholder="Search by name, SKU or tag" />
        </div>
        <FilterSelect paramName="status" label="Status" options={STATUS_OPTIONS} allLabel="All statuses" />
        <FilterSelect paramName="category" label="Category" options={categories} allLabel="All categories" />
        <FilterSelect paramName="stock" label="Stock" options={STOCK_OPTIONS} allLabel="Any stock level" />
      </div>

      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <p className="text-sm text-cocoa" role="status">
          {pluralise(total, "product")}
          {filtered ? " match your filters" : ""}
        </p>
        {filtered ? (
          <Link href="/admin/products" className="inline-flex min-h-11 items-center text-sm font-medium text-espresso underline underline-offset-4">
            Clear filters
          </Link>
        ) : null}
      </div>

      <ResponsiveTable
        rows={rows}
        columns={columns}
        rowKey={(row) => row.id}
        rowHref={(row) => `/admin/products/${row.id}`}
        caption="Products"
        empty={
          filtered ? (
            <EmptyState icon={<PackageOpen />} title="No products match" description="Try a different search, or clear the filters to see everything." />
          ) : (
            <EmptyState
              icon={<PackageOpen />}
              title="No products yet"
              description="Add your first cake, small chops pack or drink. It stays a draft until you publish it."
              action={
                canWrite ? (
                  <Link href="/admin/products/new" className={buttonVariants()}>
                    New product
                  </Link>
                ) : undefined
              }
            />
          )
        }
      />
    </div>
  );
}

function ProductCell({ row }: { row: AdminProductRow }) {
  return (
    <span className="flex min-w-0 items-center gap-3 text-left">
      <span className="relative size-12 shrink-0 overflow-hidden rounded-control border border-line bg-blush">
        {row.image ? <MediaImg image={row.image} sizes="48px" fill alt="" /> : <span className="absolute inset-0 grid place-items-center text-[0.625rem] font-medium text-cocoa">No photo</span>}
      </span>
      <span className="min-w-0">
        <span className="block font-medium break-anywhere text-espresso md:min-w-40">{row.name}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs font-normal text-muted">
          {PRODUCT_TYPE_LABELS[row.type]}
          {row.isSample ? <SampleBadge /> : null}
        </span>
      </span>
    </span>
  );
}

// ─────────────────────────────── Stock ───────────────────────────────

function stockSummary(row: AdminProductRow) {
  const active = row.variants.filter((variant) => variant.isActive);
  const units = active.reduce((sum, variant) => sum + variant.stock, 0);
  const out = active.filter((variant) => variant.stock === 0).length;
  const low = active.filter((variant) => variant.stock > 0 && variant.stock <= row.availability.lowStockThreshold).length;
  return { units, out, low, all: active.length };
}

function StockCell({ row, canWrite }: { row: AdminProductRow; canWrite: boolean }) {
  if (row.availability.mode === "made_to_order") return <span className="text-cocoa">Made to order</span>;
  if (row.availability.mode === "unavailable") return <span className="text-cocoa">Not for sale</span>;
  const { units, out, low, all } = stockSummary(row);
  return (
    <span className="inline-flex flex-col items-end gap-1 md:items-start">
      <span className="whitespace-nowrap tabular-nums">{pluralise(units, "unit")}</span>
      {out === all && all > 0 ? (
        <span className="text-xs font-medium text-danger">Sold out</span>
      ) : out > 0 || low > 0 ? (
        <span className="text-xs font-medium text-warning">{[out ? `${out} sold out` : null, low ? `${low} low` : null].filter(Boolean).join(", ")}</span>
      ) : null}
      {canWrite ? <StockEditor row={row} /> : null}
    </span>
  );
}

function StockEditor({ row }: { row: AdminProductRow }) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const router = useRouter();
  const { pending, run } = useAction();

  const reset = () => {
    setValues(Object.fromEntries(row.variants.map((variant) => [variant.id, String(variant.stock)])));
    setErrors({});
  };

  const save = async () => {
    const changed = row.variants.filter((variant) => values[variant.id] !== undefined && values[variant.id] !== String(variant.stock));
    const nextErrors: Record<string, string> = {};
    for (const variant of changed) {
      const text = values[variant.id]?.trim() ?? "";
      if (!/^\d+$/.test(text) || Number(text) > 1_000_000) nextErrors[variant.id] = "Enter a whole number from 0 to 1,000,000.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || changed.length === 0) {
      if (changed.length === 0) setOpen(false);
      return;
    }
    let allSaved = true;
    for (const variant of changed) {
      const ok = await run(() => setVariantStockAction({ productId: row.id, variantId: variant.id, stock: Number(values[variant.id]) }), {
        onFail: (failure) => setErrors((current) => ({ ...current, [variant.id]: failure.fieldErrors?.stock?.[0] ?? failure.message })),
        refresh: false,
      });
      if (!ok) allSaved = false;
    }
    if (allSaved) {
      toast.success(changed.length === 1 ? "Stock updated" : `Stock updated for ${changed.length} sizes`);
      setOpen(false);
    }
    router.refresh();
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        if (next) reset();
        setOpen(next);
      }}
    >
      <PopoverTrigger asChild>
        <Button variant="link" size="sm" className="text-xs">
          Edit stock
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(20rem,calc(100vw-1.5rem))]">
        <p className="font-semibold break-anywhere text-espresso">Stock for {row.name}</p>
        <p className="mt-1 text-xs text-muted">Units on hand per size. Low at {row.availability.lowStockThreshold} or fewer.</p>
        <form
          className="mt-3 grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          {row.variants.map((variant) => {
            const id = `stock-${row.id}-${variant.id}`;
            const error = errors[variant.id];
            return (
              <div key={variant.id} className="grid gap-1">
                <div className="flex min-w-0 items-center justify-between gap-3">
                  <Label htmlFor={id} className="min-w-0 break-anywhere">
                    {variant.label}
                    {variant.isActive ? null : <span className="ml-1 text-xs font-normal text-muted">(inactive)</span>}
                  </Label>
                  <Input
                    id={id}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={1_000_000}
                    step={1}
                    value={values[variant.id] ?? ""}
                    onChange={(event) => setValues((current) => ({ ...current, [variant.id]: event.target.value }))}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? `${id}-error` : undefined}
                    className="w-24 shrink-0 text-right tabular-nums"
                  />
                </div>
                {error ? (
                  <p id={`${id}-error`} role="alert" className="text-xs font-medium text-danger">
                    {error}
                  </p>
                ) : null}
              </div>
            );
          })}
          <div className="flex flex-col-reverse gap-2 2xs:flex-row 2xs:justify-end">
            <Button variant="ghost" size="sm" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" loading={pending}>
              Save stock
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}

// ─────────────────────────────── Badges ───────────────────────────────

function BadgeToggles({ row, canWrite }: { row: AdminProductRow; canWrite: boolean }) {
  const { run } = useAction();
  const [badges, setBadges] = useOptimistic<Product["badges"], Partial<Product["badges"]>>(row.badges, (current, change) => ({ ...current, ...change }));

  if (!canWrite) {
    const on = BADGES.filter((badge) => row.badges[badge.key]);
    return on.length ? <span className="text-cocoa">{on.map((badge) => badge.label).join(", ")}</span> : <span className="text-muted">None</span>;
  }

  const toggle = (key: BadgeKey) => {
    const change = { [key]: !badges[key] } as Partial<Product["badges"]>;
    void run(async () => {
      setBadges(change);
      return setProductBadgesAction({ id: row.id, badges: change });
    });
  };

  return (
    <span className="inline-flex flex-wrap justify-end gap-1 md:justify-start" role="group" aria-label={`Badges for ${row.name}`}>
      {BADGES.map((badge) => (
        <button
          key={badge.key}
          type="button"
          aria-pressed={badges[badge.key]}
          onClick={() => toggle(badge.key)}
          className={cn(
            "inline-flex min-h-9 items-center rounded-full border px-3 text-xs font-medium whitespace-nowrap transition-colors duration-150 ease-brand",
            badges[badge.key] ? "border-deep bg-deep text-ivory" : "border-line-strong bg-white text-cocoa hover:border-espresso hover:text-espresso",
          )}
        >
          {badge.label}
        </button>
      ))}
    </span>
  );
}

// ─────────────────────────────── Row actions ───────────────────────────────

function RowActions({ row }: { row: AdminProductRow }) {
  const router = useRouter();
  const { pending, run } = useAction();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const setStatus = (status: ProductStatus, success: string) => run(() => setProductStatusAction({ id: row.id, status }), { success });

  const duplicate = () =>
    run(() => duplicateProductAction({ id: row.id }), {
      onOk: (copy) => toast.success(`Copied as "${copy.name}" (draft)`, { action: { label: "Open", onClick: () => router.push(`/admin/products/${copy.id}`) } }),
    });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${row.name}`} loading={pending}>
            <MoreHorizontal aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem asChild>
            <Link href={`/admin/products/${row.id}`}>
              <Pencil aria-hidden="true" />
              Edit
            </Link>
          </DropdownMenuItem>
          {row.status === "published" ? (
            <DropdownMenuItem asChild>
              <a href={`/product/${row.slug}`} target="_blank" rel="noreferrer">
                <ExternalLink aria-hidden="true" />
                View on site
              </a>
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuSeparator />
          {row.status === "published" ? (
            <DropdownMenuItem onSelect={() => void setStatus("draft", `"${row.name}" is now a draft`)}>
              <EyeOff aria-hidden="true" />
              Unpublish
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onSelect={() => void setStatus("published", `"${row.name}" is live`)}>
              <Send aria-hidden="true" />
              Publish
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => void duplicate()}>
            <Copy aria-hidden="true" />
            Duplicate
          </DropdownMenuItem>
          {row.status === "archived" ? (
            <DropdownMenuItem onSelect={() => void setStatus("draft", `"${row.name}" restored as a draft`)}>
              <RotateCcw aria-hidden="true" />
              Restore as draft
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onSelect={() => void setStatus("archived", `"${row.name}" archived`)}>
              <Archive aria-hidden="true" />
              Archive
            </DropdownMenuItem>
          )}
          {row.status !== "published" ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem tone="danger" onSelect={() => setConfirmDelete(true)}>
                <Trash2 aria-hidden="true" />
                Delete
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmAction
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Delete "${row.name}"?`}
        description="The product is removed permanently. Past orders keep their own record of it. This cannot be undone."
        confirmLabel="Delete product"
        action={() => deleteProductAction({ id: row.id })}
        success={`"${row.name}" deleted`}
      />
    </>
  );
}
