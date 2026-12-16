"use client";

import { ArrowDown, ArrowUp, FolderTree, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { ActionResult } from "@/lib/result";
import { pluralise } from "@/lib/utils";
import { PRODUCT_TYPE_LABELS } from "@/modules/catalog/types";
import { deleteCategoryAction, reorderCategoriesAction } from "@/modules/catalog/admin-actions";
import { CategoryGlyph } from "@/components/brand/logo";
import { MediaImg } from "@/components/brand/media-image";
import { EmptyState } from "@/components/data/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toaster";
import { ConfirmAction, moved } from "@/components/admin/catalog/shared";
import { CategorySheet } from "@/components/admin/categories/category-sheet";
import type { CategoryRow } from "@/components/admin/categories/types";

type SaveState = "idle" | "waiting" | "saving" | "saved" | "failed";

/** Moves are saved together once the buttons have been still for this long. */
const SAVE_DELAY_MS = 600;

const SAVE_TEXT: Record<SaveState, string> = {
  idle: "",
  waiting: "Order changed. Saving…",
  saving: "Saving the new order…",
  saved: "Order saved. The shop menus now follow it.",
  failed: "The order was not saved.",
};

export interface CategoryListProps {
  categories: CategoryRow[];
  canWrite: boolean;
}

/** Categories in display order, with reordering by buttons (keyboard and touch), editing and deleting. */
export function CategoryList({ categories, canWrite }: CategoryListProps) {
  const router = useRouter();
  const [order, setOrder] = useState(() => categories.map((category) => category.id));
  const [synced, setSynced] = useState(categories);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [announcement, setAnnouncement] = useState("");
  const [editing, setEditing] = useState<{ key: number; category: CategoryRow | null } | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const queued = useRef<string[] | null>(null);
  const inFlight = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const serverOrder = useRef(categories.map((category) => category.id));

  // New data from the server (after a save, an edit or a delete): follow it unless a move is still being saved.
  if (categories !== synced) {
    setSynced(categories);
    if (saveState !== "waiting" && saveState !== "saving") setOrder(categories.map((category) => category.id));
  }
  useEffect(() => {
    serverOrder.current = categories.map((category) => category.id);
  }, [categories]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const byId = new Map(categories.map((category) => [category.id, category]));
  const rows = order.map((id) => byId.get(id)).filter((row): row is CategoryRow => Boolean(row));

  const flush = async () => {
    if (inFlight.current || !queued.current) return;
    const next = queued.current;
    queued.current = null;
    inFlight.current = true;
    setSaveState("saving");
    let result: ActionResult<{ count: number }> | null;
    try {
      result = await reorderCategoriesAction({ orderedIds: next });
    } catch {
      result = null;
    }
    inFlight.current = false;
    if (!result?.ok) {
      queued.current = null;
      setSaveState("failed");
      setOrder(serverOrder.current);
      toast.error(result?.message ?? "We could not reach the server. Check your connection and try again.");
      router.refresh();
      return;
    }
    if (queued.current) {
      void flush();
      return;
    }
    setSaveState("saved");
    router.refresh();
  };

  const move = (index: number, by: -1 | 1) => {
    const row = rows[index];
    if (!row) return;
    const next = moved(order, index, by);
    setOrder(next);
    setAnnouncement(`${row.name} moved to position ${index + by + 1} of ${next.length}.`);
    queued.current = next;
    setSaveState("waiting");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void flush(), SAVE_DELAY_MS);
    // The row moves in the page; keep focus on the button that was pressed, or its partner at either end.
    window.requestAnimationFrame(() => {
      const pressed = document.getElementById(`category-${row.id}-${by === -1 ? "up" : "down"}`) as HTMLButtonElement | null;
      const partner = document.getElementById(`category-${row.id}-${by === -1 ? "down" : "up"}`) as HTMLButtonElement | null;
      (pressed && !pressed.disabled ? pressed : partner)?.focus();
    });
  };

  const openEditor = (category: CategoryRow | null) => {
    setEditing({ key: Date.now(), category });
    setSheetOpen(true);
  };

  const live = [announcement, SAVE_TEXT[saveState]].filter(Boolean).join(" ");

  return (
    <div className="grid min-w-0 gap-4">
      <div className="flex min-w-0 flex-col gap-3 2xs:flex-row 2xs:flex-wrap 2xs:items-center 2xs:justify-between">
        <p className="text-sm text-cocoa">
          {pluralise(rows.length, "category", "categories")}, in the order the shop shows them.
        </p>
        {canWrite ? (
          <Button onClick={() => openEditor(null)}>
            <Plus aria-hidden="true" />
            New category
          </Button>
        ) : null}
      </div>

      <p role="status" aria-live="polite" className={saveState === "failed" ? "text-sm font-medium text-danger" : "text-sm text-muted"}>
        {canWrite ? live : ""}
      </p>

      {rows.length === 0 ? (
        <EmptyState
          icon={<FolderTree />}
          title="No categories yet"
          description="Categories group the menu in the shop: cakes, small chops, drinks. Every product belongs to one."
          action={canWrite ? <Button onClick={() => openEditor(null)}>New category</Button> : undefined}
        />
      ) : (
        <ol aria-label="Categories in display order" className="grid min-w-0 gap-3">
          {rows.map((row, index) => (
            <CategoryItem
              key={row.id}
              row={row}
              index={index}
              count={rows.length}
              canWrite={canWrite}
              onMove={(by) => move(index, by)}
              onEdit={() => openEditor(row)}
            />
          ))}
        </ol>
      )}

      {editing ? <CategorySheet key={editing.key} open={sheetOpen} onOpenChange={setSheetOpen} category={editing.category} /> : null}
    </div>
  );
}

function countSummary(counts: CategoryRow["counts"]): string {
  if (counts.total === 0) return "No products";
  if (counts.published === counts.total) return counts.total === 1 ? "Live in the shop" : "All live in the shop";
  const parts = [counts.published ? `${counts.published} live` : null, counts.draft ? `${counts.draft} draft` : null, counts.archived ? `${counts.archived} archived` : null].filter(Boolean);
  return parts.join(" · ");
}

interface CategoryItemProps {
  row: CategoryRow;
  index: number;
  count: number;
  canWrite: boolean;
  onMove: (by: -1 | 1) => void;
  onEdit: () => void;
}

function CategoryItem({ row, index, count, canWrite, onMove, onEdit }: CategoryItemProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <li className="@container min-w-0 rounded-panel border border-line bg-white p-4">
      <div className="flex min-w-0 flex-col gap-4 @2xl:flex-row @2xl:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span aria-hidden="true" className="hidden w-5 shrink-0 pt-3 text-right text-sm text-muted tabular-nums @xs:block">
            {index + 1}
          </span>
          <span className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-control border border-line bg-blush text-espresso">
            {row.image ? <MediaImg image={row.image} sizes="48px" fill alt="" /> : <CategoryGlyph glyph={row.glyph} className="size-5" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-semibold break-anywhere text-espresso">{row.name}</span>
              {row.isActive ? null : (
                <Badge size="sm" tone="neutral">
                  Hidden
                </Badge>
              )}
            </p>
            <p className="mt-0.5 text-sm break-anywhere text-muted">/shop/{row.slug}</p>
            {row.description ? <p className="mt-1 line-clamp-2 text-sm break-anywhere text-cocoa">{row.description}</p> : null}
            <p className="mt-1 text-xs text-muted">New products: {PRODUCT_TYPE_LABELS[row.defaultProductType].toLowerCase()}</p>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-0.5 text-sm @2xl:w-44 @2xl:items-end @2xl:text-right">
          <span className="font-medium text-espresso">{pluralise(row.counts.total, "product")}</span>
          {row.counts.total > 0 ? <span className="text-cocoa">{countSummary(row.counts)}</span> : null}
          {row.counts.total > 0 ? (
            <Link href={`/admin/products?category=${row.id}`} className="inline-flex min-h-11 w-fit items-center font-medium text-espresso underline decoration-line-strong underline-offset-4 hover:decoration-espresso @2xl:min-h-9">
              See products<span className="sr-only"> in {row.name}</span>
            </Link>
          ) : null}
        </div>

        {canWrite ? (
          <div className="flex min-w-0 flex-wrap items-center gap-1 @2xl:shrink-0 @2xl:justify-end">
            <Button id={`category-${row.id}-up`} variant="ghost" size="icon" aria-label={`Move ${row.name} up`} disabled={index === 0} onClick={() => onMove(-1)}>
              <ArrowUp aria-hidden="true" />
            </Button>
            <Button id={`category-${row.id}-down`} variant="ghost" size="icon" aria-label={`Move ${row.name} down`} disabled={index >= count - 1} onClick={() => onMove(1)}>
              <ArrowDown aria-hidden="true" />
            </Button>
            <Button variant="secondary" size="sm" className="min-h-11 min-w-11 px-3 @xs:px-4" onClick={onEdit} aria-label={`Edit ${row.name}`}>
              <Pencil aria-hidden="true" />
              <span className="hidden @xs:inline">Edit</span>
            </Button>
            <Button variant="ghost" size="icon" className="text-danger" aria-label={`Delete ${row.name}`} onClick={() => setConfirmDelete(true)}>
              <Trash2 aria-hidden="true" />
            </Button>
            <ConfirmAction
              open={confirmDelete}
              onOpenChange={setConfirmDelete}
              title={`Delete ${row.name}?`}
              description={
                row.counts.total > 0
                  ? `${pluralise(row.counts.total, "product")} still belong${row.counts.total === 1 ? "s" : ""} to this category, so it cannot be deleted until they are moved to another category or deleted.`
                  : "The category is removed from the shop for good. This cannot be undone."
              }
              confirmLabel="Delete category"
              action={() => deleteCategoryAction({ id: row.id })}
              success={`${row.name} deleted`}
            />
          </div>
        ) : null}
      </div>
    </li>
  );
}
