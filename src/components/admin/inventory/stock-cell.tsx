"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import type { ActionResult } from "@/lib/result";
import { setInventoryStockAction } from "@/modules/catalog/staff-inventory-actions";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/components/ui/toaster";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export interface StockCellProps {
  productId: string;
  productName: string;
  variantId: string;
  variantLabel: string;
  stock: number;
  threshold: number;
  isActive: boolean;
  canWrite: boolean;
}

/** Sold out or low, by the same rule as the overview and the low-stock email (active sizes only). */
export function StockLevel({ stock, threshold, isActive }: { stock: number; threshold: number; isActive: boolean }) {
  if (!isActive) return null;
  if (stock <= 0)
    return (
      <Badge size="sm" tone="danger">
        Sold out
      </Badge>
    );
  if (stock <= threshold)
    return (
      <Badge size="sm" tone="warning">
        Low
      </Badge>
    );
  return null;
}

/**
 * Units on hand for one size, changed in place. The save sends the count the page showed, so a
 * sale that happened in the meantime is not silently overwritten; "Saved" stays until the next edit.
 */
export function StockCell({ productId, productName, variantId, variantLabel, stock, threshold, isActive, canWrite }: StockCellProps) {
  const id = useId();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [text, setText] = useState(String(stock));
  const [expected, setExpected] = useState(stock);
  const [seen, setSeen] = useState(stock);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The server's count changed (after a save, a refresh or an order): follow it unless an edit is under way.
  if (stock !== seen) {
    setSeen(stock);
    setExpected(stock);
    if (text.trim() === String(seen) || saved) setText(String(stock));
  }

  if (!canWrite) {
    return (
      <span className="inline-flex flex-wrap items-center justify-end gap-2 md:justify-start">
        <span className="font-semibold text-espresso tabular-nums">{stock.toLocaleString("en-NG")}</span>
        <StockLevel stock={stock} threshold={threshold} isActive={isActive} />
      </span>
    );
  }

  const trimmed = text.trim();
  const dirty = trimmed !== String(expected);

  const save = () => {
    if (!dirty || pending) return;
    if (!/^\d+$/.test(trimmed) || Number(trimmed) > 1_000_000) {
      setError("Enter a whole number from 0 to 1,000,000.");
      setSaved(false);
      return;
    }
    const next = Number(trimmed);
    setError(null);
    startTransition(async () => {
      let result: ActionResult<{ stock: number }>;
      try {
        result = await setInventoryStockAction({ productId, variantId, expected, stock: next });
      } catch {
        setError("We could not reach the server. Check your connection and try again.");
        return;
      }
      if (!result.ok) {
        const current = result.details?.stock;
        if (typeof current === "number") setExpected(current);
        setError(result.fieldErrors?.stock?.[0] ?? result.message);
        setSaved(false);
        router.refresh();
        return;
      }
      setExpected(result.data.stock);
      setText(String(result.data.stock));
      setSaved(true);
      // The row may leave a filtered list (low, sold out) once it refreshes, so say so here too.
      toast.success(`${productName}, ${variantLabel}: ${result.data.stock.toLocaleString("en-NG")} in stock`);
      router.refresh();
    });
  };

  const describedBy = [error ? `${id}-error` : null, saved ? `${id}-saved` : null].filter(Boolean).join(" ") || undefined;

  return (
    <div className="flex min-w-0 flex-col items-end gap-1 md:items-start">
      <form
        noValidate
        className="flex min-w-0 flex-wrap items-center justify-end gap-2 md:flex-nowrap md:justify-start"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <label htmlFor={id} className="sr-only">
          Units of {productName}, {variantLabel}
        </label>
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          min={0}
          max={1_000_000}
          step={1}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setSaved(false);
            setError(null);
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className="w-24 text-right tabular-nums"
        />
        <Button type="submit" size="sm" variant={dirty ? "primary" : "secondary"} className="min-h-11" disabled={!dirty} loading={pending}>
          Save<span className="sr-only"> stock for {variantLabel}</span>
        </Button>
      </form>
      <div className="flex min-h-5 flex-wrap items-center justify-end gap-2 md:justify-start" aria-live="polite">
        {saved && !dirty ? (
          <span id={`${id}-saved`} className="inline-flex items-center gap-1 text-xs font-medium text-success">
            <Check aria-hidden="true" className="size-3.5" />
            Saved
          </span>
        ) : dirty && !error ? (
          <span className="text-xs text-muted">Not saved yet</span>
        ) : null}
        <StockLevel stock={stock} threshold={threshold} isActive={isActive} />
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="max-w-64 text-right text-xs font-medium text-danger md:text-left">
          {error}
        </p>
      ) : null}
    </div>
  );
}
