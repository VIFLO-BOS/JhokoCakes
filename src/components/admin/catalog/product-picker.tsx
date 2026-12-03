"use client";

import { Search, X } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type PickerProduct = { id: string; name: string; status: "draft" | "published" | "archived"; categoryName: string };

export interface ProductPickerProps {
  /** Selected product ids, in order. */
  value: string[];
  onChange: (ids: string[]) => void;
  options: PickerProduct[];
  label: string;
  hint?: string;
  /** The most products that may be chosen. */
  max: number;
  /** Ids that cannot be chosen (the product being edited). */
  exclude?: string[];
  disabled?: boolean;
  error?: string;
}

const SHOWN = 40;

/** Search and tick products. Chosen ones show as removable chips above the list, in the order picked. */
export function ProductPicker({ value, onChange, options, label, hint, max, exclude = [], disabled, error }: ProductPickerProps) {
  const id = useId();
  const [query, setQuery] = useState("");
  const byId = useMemo(() => new Map(options.map((option) => [option.id, option])), [options]);
  const selected = new Set(value);
  const full = value.length >= max;

  const matches = useMemo(() => {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return options.filter((option) => !exclude.includes(option.id) && terms.every((term) => `${option.name} ${option.categoryName}`.toLowerCase().includes(term)));
  }, [options, exclude, query]);

  const toggle = (productId: string) => {
    if (selected.has(productId)) onChange(value.filter((other) => other !== productId));
    else if (!full) onChange([...value, productId]);
  };

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3">
        <Label htmlFor={`${id}-search`}>{label}</Label>
        <span className="text-xs text-muted tabular-nums">
          {value.length} of {max}
        </span>
      </div>
      {hint ? (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}

      {value.length > 0 ? (
        <ul className="flex min-w-0 flex-wrap gap-1.5" aria-label={`Chosen for ${label.toLowerCase()}`}>
          {value.map((productId) => {
            const product = byId.get(productId);
            const name = product?.name ?? "A product that no longer exists";
            return (
              <li key={productId} className="inline-flex min-h-8 max-w-full min-w-0 items-center gap-0.5 rounded-full bg-blush py-0.5 pr-0.5 pl-3 text-sm text-espresso">
                <span className="min-w-0 break-anywhere">
                  {name}
                  {product && product.status !== "published" ? <span className="text-cocoa"> ({product.status})</span> : null}
                </span>
                <button
                  type="button"
                  aria-label={`Remove ${name}`}
                  disabled={disabled}
                  onClick={() => onChange(value.filter((other) => other !== productId))}
                  className="relative inline-flex size-7 shrink-0 items-center justify-center rounded-full text-cocoa after:absolute after:inset-x-0 after:-inset-y-2 not-disabled:hover:bg-blush-soft not-disabled:hover:text-espresso"
                >
                  <X aria-hidden="true" className="size-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}

      <div className="relative min-w-0">
        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-cocoa" />
        <Input
          id={`${id}-search`}
          type="search"
          value={query}
          disabled={disabled}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search products"
          autoComplete="off"
          aria-describedby={[hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined}
          aria-invalid={error ? true : undefined}
          className="pl-10"
        />
      </div>

      <div className="max-h-64 min-w-0 overflow-y-auto rounded-control border border-line bg-white">
        {matches.length === 0 ? (
          <p className="p-3 text-sm text-muted">{options.length === 0 ? "There are no other products yet." : "No products match that search."}</p>
        ) : (
          <ul className="divide-y divide-line">
            {matches.slice(0, SHOWN).map((option) => {
              const checked = selected.has(option.id);
              const optionId = `${id}-${option.id}`;
              return (
                <li key={option.id} className={cn("flex min-h-11 min-w-0 items-center gap-3 px-3 py-2", !checked && full && "opacity-60")}>
                  <Checkbox id={optionId} checked={checked} disabled={disabled || (!checked && full)} onCheckedChange={() => toggle(option.id)} />
                  <Label htmlFor={optionId} className="min-w-0 flex-1 cursor-pointer font-normal break-anywhere">
                    {option.name}
                    <span className="block text-xs text-muted">
                      {option.categoryName}
                      {option.status !== "published" ? ` · ${option.status}` : ""}
                    </span>
                  </Label>
                </li>
              );
            })}
          </ul>
        )}
        {matches.length > SHOWN ? <p className="border-t border-line p-3 text-xs text-muted">Showing {SHOWN} of {matches.length}. Search to narrow the list.</p> : null}
      </div>
      {full ? <p className="text-xs text-muted">Limit reached. Remove one to choose another.</p> : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
