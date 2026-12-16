"use client";

import { ArrowDown, ArrowUp, Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { ActionResult } from "@/lib/result";
import { reorderContentItemsAction } from "@/modules/content/admin-actions";
import { setContentItemPublishedAction } from "@/modules/content/staff-content-actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toaster";
import { ConfirmAction, moved } from "@/components/admin/catalog/shared";

/** Pieces shared by the gallery, testimonial and FAQ lists. */

export type ItemKind = "testimonials" | "faqs" | "gallery";

type SaveState = "idle" | "waiting" | "saving" | "saved" | "failed";

/** Moves are saved together once the buttons have been still for this long. */
const SAVE_DELAY_MS = 600;
const OFFLINE = "We could not reach the server. Check your connection and try again.";

/**
 * A list in display order that staff reorder with buttons. The new order shows at once and is saved
 * shortly after the last move; a failure puts the server's order back.
 */
export function useReorder<T extends { id: string }>({ items, kind, idPrefix, name, savedText }: { items: T[]; kind: ItemKind; idPrefix: string; name: (item: T) => string; savedText: string }) {
  const router = useRouter();
  const [order, setOrder] = useState(() => items.map((item) => item.id));
  const [synced, setSynced] = useState(items);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [announcement, setAnnouncement] = useState("");
  const queued = useRef<string[] | null>(null);
  const inFlight = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const serverOrder = useRef(items.map((item) => item.id));

  // New data from the server (after a save, an edit or a delete): follow it unless a move is still being saved.
  if (items !== synced) {
    setSynced(items);
    if (saveState !== "waiting" && saveState !== "saving") setOrder(items.map((item) => item.id));
  }
  useEffect(() => {
    serverOrder.current = items.map((item) => item.id);
  }, [items]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const byId = new Map(items.map((item) => [item.id, item]));
  const known = order.filter((id) => byId.has(id));
  // Anything the server has that this order does not know yet (just added) goes at the end.
  const ids = [...known, ...items.map((item) => item.id).filter((id) => !known.includes(id))];
  const rows = ids.map((id) => byId.get(id)).filter((row): row is T => Boolean(row));

  const flush = async () => {
    if (inFlight.current || !queued.current) return;
    const next = queued.current;
    queued.current = null;
    inFlight.current = true;
    setSaveState("saving");
    let result: ActionResult<{ count: number }> | null;
    try {
      result = await reorderContentItemsAction({ kind, orderedIds: next });
    } catch {
      result = null;
    }
    inFlight.current = false;
    if (!result?.ok) {
      queued.current = null;
      setSaveState("failed");
      setOrder(serverOrder.current);
      toast.error(result?.message ?? OFFLINE);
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
    const next = moved(ids, index, by);
    setOrder(next);
    setAnnouncement(`${name(row)} moved to position ${index + by + 1} of ${next.length}.`);
    queued.current = next;
    setSaveState("waiting");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void flush(), SAVE_DELAY_MS);
    // The row moves in the page; keep focus on the button that was pressed, or its partner at either end.
    window.requestAnimationFrame(() => {
      const pressed = document.getElementById(`${idPrefix}-${row.id}-${by === -1 ? "up" : "down"}`) as HTMLButtonElement | null;
      const partner = document.getElementById(`${idPrefix}-${row.id}-${by === -1 ? "down" : "up"}`) as HTMLButtonElement | null;
      (pressed && !pressed.disabled ? pressed : partner)?.focus();
    });
  };

  const stateText: Record<SaveState, string> = {
    idle: "",
    waiting: "Order changed. Saving…",
    saving: "Saving the new order…",
    saved: savedText,
    failed: "The new order was not saved.",
  };

  return { rows, move, saveState, live: [announcement, stateText[saveState]].filter(Boolean).join(" ") };
}

/** The polite announcement under a reorderable list. */
export function ReorderStatus({ text, failed }: { text: string; failed: boolean }) {
  return (
    <p role="status" aria-live="polite" className={failed ? "min-h-5 text-sm font-medium text-danger" : "min-h-5 text-sm text-muted"}>
      {text}
    </p>
  );
}

/** Shows or hides one item on the site straight away. */
function PublishSwitch({ kind, id, isPublished, label }: { kind: ItemKind; id: string; isPublished: boolean; label: string }) {
  const router = useRouter();
  const switchId = useId();
  const [pending, setPending] = useState(false);
  const [optimistic, setOptimistic] = useState<boolean | null>(null);
  const checked = optimistic ?? isPublished;

  // Once the server agrees, drop the optimistic value.
  if (optimistic !== null && !pending && optimistic === isPublished) setOptimistic(null);

  const toggle = async (next: boolean) => {
    setPending(true);
    setOptimistic(next);
    let result: ActionResult<{ id: string; isPublished: boolean }> | null;
    try {
      result = await setContentItemPublishedAction({ kind, id, isPublished: next });
    } catch {
      result = null;
    }
    setPending(false);
    if (!result?.ok) {
      setOptimistic(null);
      toast.error(result?.message ?? OFFLINE);
      return;
    }
    toast.success(next ? `${label} is now shown on the site` : `${label} is now hidden from the site`);
    router.refresh();
  };

  return (
    <div className="flex min-h-11 items-center gap-2.5">
      <Switch id={switchId} checked={checked} disabled={pending} onCheckedChange={(value) => void toggle(value)} />
      <Label htmlFor={switchId} className="text-sm font-medium">
        {checked ? "Shown on the site" : "Hidden"}
      </Label>
    </div>
  );
}

export interface ItemRowProps {
  kind: ItemKind;
  idPrefix: string;
  id: string;
  index: number;
  count: number;
  /** A short name for accessible labels and messages: "the photo “Set for the reception”". */
  label: string;
  /** Title-cased version of `label` for the start of a sentence. */
  sentenceLabel: string;
  thumbnail?: ReactNode;
  children: ReactNode;
  isPublished: boolean;
  disabled?: boolean;
  onMove: (by: -1 | 1) => void;
  onEdit: () => void;
  deleteTitle: string;
  deleteDescription: ReactNode;
  onDelete: () => Promise<ActionResult<unknown>>;
  deleteSuccess: string;
}

/** One item in a reorderable content list: summary, show/hide switch, move, edit and delete. */
export function ItemRow({ kind, idPrefix, id, index, count, label, sentenceLabel, thumbnail, children, isPublished, disabled, onMove, onEdit, deleteTitle, deleteDescription, onDelete, deleteSuccess }: ItemRowProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  return (
    <li className="@container min-w-0 rounded-panel border border-line bg-white p-4">
      <div className="flex min-w-0 flex-col gap-3 @2xl:flex-row @2xl:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span aria-hidden="true" className="hidden w-5 shrink-0 pt-0.5 text-right text-sm text-muted tabular-nums @xs:block">
            {index + 1}
          </span>
          {thumbnail}
          <div className="min-w-0 flex-1">{children}</div>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-3 @2xl:border-t-0 @2xl:pt-0">
          <PublishSwitch kind={kind} id={id} isPublished={isPublished} label={sentenceLabel} />
          <span className="inline-flex flex-wrap items-center gap-1">
            <OrderButtons idBase={`${idPrefix}-${id}`} index={index} count={count} onMove={onMove} label={label} disabled={disabled} />
            <Button variant="ghost" size="icon" aria-label={`Edit ${label}`} onClick={onEdit}>
              <Pencil aria-hidden="true" />
            </Button>
            <Button variant="ghost" size="icon" aria-label={`Delete ${label}`} onClick={() => setConfirmDelete(true)} className="text-danger">
              <Trash2 aria-hidden="true" />
            </Button>
          </span>
        </div>
      </div>
      <ConfirmAction open={confirmDelete} onOpenChange={setConfirmDelete} title={deleteTitle} description={deleteDescription} confirmLabel="Delete" action={onDelete} success={deleteSuccess} />
    </li>
  );
}

/** Up and down buttons with ids, so focus can follow the row after it moves (`<idBase>-up` / `-down`). */
export function OrderButtons({ idBase, index, count, onMove, label, disabled }: { idBase: string; index: number; count: number; onMove: (by: -1 | 1) => void; label: string; disabled?: boolean }) {
  return (
    <span className="inline-flex shrink-0 gap-1">
      <Button id={`${idBase}-up`} variant="ghost" size="icon" aria-label={`Move ${label} up`} disabled={disabled || index === 0} onClick={() => onMove(-1)}>
        <ArrowUp aria-hidden="true" />
      </Button>
      <Button id={`${idBase}-down`} variant="ghost" size="icon" aria-label={`Move ${label} down`} disabled={disabled || index >= count - 1} onClick={() => onMove(1)}>
        <ArrowDown aria-hidden="true" />
      </Button>
    </span>
  );
}
