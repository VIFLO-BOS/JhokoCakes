"use client";

import { Check, Search, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { SORT_LABELS, SORT_OPTIONS } from "@/modules/catalog/types";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { activeFilterCount, isFiltered, priceFilterLabel, type ShopParams } from "@/components/shop/params";
import { useShopNav } from "@/components/shop/shop-nav";

/**
 * Search, sort, price range and "show only" filters (ARCHITECTURE §15.3, §17).
 * From `lg` up every control sits inline above the grid and applies at once. Below `lg` the
 * search stays visible and everything else moves into a bottom sheet with an "apply" bar;
 * the filters in force show as removable chips.
 */

type PriceRange = { min: number; max: number };

const SEARCH_DEBOUNCE_MS = 350;

const TOGGLES = [
  { key: "bestseller", label: "Bestsellers" },
  { key: "isNew", label: "New" },
  { key: "available", label: "Available now" },
] as const satisfies readonly { key: keyof ShopParams; label: string }[];

type ToggleKey = (typeof TOGGLES)[number]["key"];

function toggled<T extends Partial<Record<ToggleKey, boolean>>>(base: T, key: ToggleKey, value: boolean): T {
  const next = { ...base };
  next[key] = value as T[ToggleKey];
  return next;
}

/** Digits only, at most nine of them. */
function cleanNaira(value: string): string {
  return value.replace(/\D/g, "").slice(0, 9);
}

/** The typed pair as filter values: empty means no limit; a reversed pair is put in order. */
function readPricePair(minText: string, maxText: string): Pick<ShopParams, "min" | "max"> {
  let min = minText ? Number(minText) : null;
  let max = maxText ? Number(maxText) : null;
  if (min !== null && max !== null && min > max) [min, max] = [max, min];
  return { min: min === 0 ? null : min, max };
}

function rangeHint(range: PriceRange): string | null {
  if (range.max <= 0) return null;
  return `Our starting prices run from ${formatMoney(range.min)} to ${formatMoney(range.max)}.`;
}

export function ShopToolbar({ priceRange, searchLabel }: { priceRange: PriceRange; searchLabel: string }) {
  const { params, reset } = useShopNav();
  return (
    <div className="grid min-w-0 gap-3">
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center">
        <ShopSearch label={searchLabel} className="sm:flex-1" />
        <FiltersSheet priceRange={priceRange} className="lg:hidden" />
        <SortSelect className="hidden lg:flex" />
      </div>
      <div className="hidden min-w-0 flex-wrap items-start gap-x-8 gap-y-4 lg:flex">
        <PriceForm priceRange={priceRange} />
        <ShowOnly />
        {isFiltered(params) ? (
          <Button variant="ghost" onClick={reset} className="mt-7 ml-auto">
            <X aria-hidden="true" />
            Clear all
          </Button>
        ) : null}
      </div>
      <ActiveChips className="lg:hidden" />
    </div>
  );
}

// ─────────────────────────────── Search ───────────────────────────────

function ShopSearch({ label, className }: { label: string; className?: string }) {
  const id = useId();
  const { basePath, params, pending, update } = useShopNav();
  const [text, setText] = useState(params.q);
  /** The last value written to the address, to tell this box's own updates from changes elsewhere. */
  const written = useRef(params.q);
  const updateRef = useRef(update);
  useEffect(() => {
    updateRef.current = update;
  });

  // The address changed from elsewhere ("clear all", a chip, the back button): show its value.
  useEffect(() => {
    if (params.q === written.current) return;
    written.current = params.q;
    setText(params.q);
  }, [params.q]);

  // Write the typed text to the address once typing pauses.
  useEffect(() => {
    const next = text.trim();
    if (next === written.current) return;
    const timer = window.setTimeout(() => {
      written.current = next;
      updateRef.current({ q: next });
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [text]);

  // Without JavaScript this is a plain GET form; with it, Enter applies the search at once.
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = text.trim();
    if (next === written.current) return;
    written.current = next;
    update({ q: next });
  };

  return (
    <form role="search" action={basePath} method="get" onSubmit={onSubmit} className={cn("relative w-full min-w-0", className)}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-cocoa">
        {pending ? <Spinner className="size-4" label="Updating results" /> : <Search aria-hidden="true" className="size-4" />}
      </span>
      <Input
        id={id}
        name="q"
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        maxLength={80}
        placeholder={label}
        value={text}
        onChange={(event) => setText(event.target.value)}
        className="pr-11 pl-10 [&::-webkit-search-cancel-button]:appearance-none"
      />
      {text ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => setText("")}
          className="absolute top-0 right-0 inline-flex size-11 items-center justify-center rounded-control text-cocoa transition-colors duration-150 ease-brand hover:text-espresso"
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      ) : null}
    </form>
  );
}

// ─────────────────────────────── Sort (inline) ───────────────────────────────

function SortSelect({ className }: { className?: string }) {
  const id = useId();
  const { params, update } = useShopNav();
  return (
    <div className={cn("min-w-0 shrink-0 items-center gap-2.5", className)}>
      <Label htmlFor={id} className="whitespace-nowrap text-cocoa">
        Sort by
      </Label>
      <NativeSelect id={id} value={params.sort ?? "featured"} onChange={(event) => update({ sort: event.target.value === "featured" ? null : (event.target.value as ShopParams["sort"]) })} wrapperClassName="w-52">
        {SORT_OPTIONS.map((option) => (
          <option key={option} value={option}>
            {SORT_LABELS[option]}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}

// ─────────────────────────────── Price (inline) ───────────────────────────────

function PriceInput({ id, label, value, onChange, placeholder }: { id: string; label: string; value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <div className="relative min-w-0 flex-1">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-cocoa">
        ₦
      </span>
      <Input id={id} inputMode="numeric" autoComplete="off" placeholder={placeholder} value={value} onChange={(event) => onChange(cleanNaira(event.target.value))} className="pl-8 tabular-nums" />
    </div>
  );
}

function PriceForm({ priceRange }: { priceRange: PriceRange }) {
  const id = useId();
  const { params, update } = useShopNav();
  const [minText, setMinText] = useState(params.min?.toString() ?? "");
  const [maxText, setMaxText] = useState(params.max?.toString() ?? "");

  // Show the address's values whenever they change (a chip, "clear all", the back button).
  useEffect(() => {
    setMinText(params.min?.toString() ?? "");
    setMaxText(params.max?.toString() ?? "");
  }, [params.min, params.max]);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    update(readPricePair(minText, maxText));
  };

  return (
    <form onSubmit={onSubmit} className="min-w-0">
      <fieldset className="min-w-0">
        <legend className="mb-1.5 text-sm font-medium text-espresso">Starting price</legend>
        <div className="flex items-center gap-2">
          <div className="flex w-64 items-center gap-2">
            <PriceInput id={`${id}-min`} label="Lowest starting price, in naira" placeholder="Min" value={minText} onChange={setMinText} />
            <span aria-hidden="true" className="text-muted">
              –
            </span>
            <PriceInput id={`${id}-max`} label="Highest starting price, in naira" placeholder="Max" value={maxText} onChange={setMaxText} />
          </div>
          <Button type="submit" variant="secondary">
            Apply
          </Button>
        </div>
        {rangeHint(priceRange) ? <p className="mt-1.5 text-xs text-muted">{rangeHint(priceRange)}</p> : null}
      </fieldset>
    </form>
  );
}

// ─────────────────────────────── Show only (inline) ───────────────────────────────

function ShowOnly() {
  const labelId = useId();
  const { params, update } = useShopNav();
  return (
    <div role="group" aria-labelledby={labelId} className="min-w-0">
      <p id={labelId} className="mb-1.5 text-sm font-medium text-espresso">
        Show only
      </p>
      <div className="flex flex-wrap gap-2">
        {TOGGLES.map((toggle) => {
          const on = params[toggle.key];
          return (
            <button
              key={toggle.key}
              type="button"
              aria-pressed={on}
              onClick={() => update(toggled({}, toggle.key, !on))}
              className={cn(
                "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors duration-150 ease-brand",
                on ? "border-deep bg-deep text-ivory" : "border-line-strong bg-white text-espresso hover:border-espresso",
              )}
            >
              {on ? <Check aria-hidden="true" className="size-4" strokeWidth={2.5} /> : null}
              {toggle.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ─────────────────────────────── Bottom sheet (below lg) ───────────────────────────────

type Draft = { sort: ShopParams["sort"]; minText: string; maxText: string } & Record<ToggleKey, boolean>;

function draftFrom(params: ShopParams): Draft {
  return { sort: params.sort, minText: params.min?.toString() ?? "", maxText: params.max?.toString() ?? "", bestseller: params.bestseller, isNew: params.isNew, available: params.available };
}

const EMPTY_DRAFT: Draft = { sort: null, minText: "", maxText: "", bestseller: false, isNew: false, available: false };

function FiltersSheet({ priceRange, className }: { priceRange: PriceRange; className?: string }) {
  const id = useId();
  const { params, update } = useShopNav();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(() => draftFrom(params));
  const count = activeFilterCount(params) + (params.sort ? 1 : 0);
  const hint = rangeHint(priceRange);

  const openSheet = () => {
    setDraft(draftFrom(params));
    setOpen(true);
  };

  const apply = () => {
    update({ sort: draft.sort, ...readPricePair(draft.minText, draft.maxText), bestseller: draft.bestseller, isNew: draft.isNew, available: draft.available });
    setOpen(false);
  };

  return (
    <>
      <Button variant="secondary" onClick={openSheet} aria-haspopup="dialog" aria-expanded={open} className={cn("w-full sm:w-auto", className)}>
        <SlidersHorizontal aria-hidden="true" />
        Filter and sort
        {count > 0 ? (
          <span className="grid min-w-6 place-items-center rounded-full bg-deep px-1.5 text-xs leading-6 text-ivory">
            {count}
            <span className="sr-only"> in use</span>
          </span>
        ) : null}
      </Button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom">
          <SheetHeader>
            <SheetTitle>Filter and sort</SheetTitle>
            <SheetDescription>Choices apply when you show the results.</SheetDescription>
          </SheetHeader>
          <SheetBody className="flex flex-col gap-7">
            <fieldset className="min-w-0">
              <legend className="mb-2 text-sm font-semibold text-espresso">Sort by</legend>
              <div className="grid gap-0.5">
                {SORT_OPTIONS.map((option) => {
                  const value = option === "featured" ? null : option;
                  return (
                    <label key={option} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-control px-1 text-base text-espresso">
                      <input type="radio" name={`${id}-sort`} checked={draft.sort === value} onChange={() => setDraft((current) => ({ ...current, sort: value }))} className="size-5 shrink-0 accent-deep" />
                      {SORT_LABELS[option]}
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="min-w-0">
              <legend className="mb-2 text-sm font-semibold text-espresso">Starting price</legend>
              <div className="grid grid-cols-1 gap-3 2xs:grid-cols-2">
                <div className="flex min-w-0 flex-col gap-1.5">
                  <Label htmlFor={`${id}-min`}>Lowest (₦)</Label>
                  <Input id={`${id}-min`} inputMode="numeric" autoComplete="off" placeholder="No minimum" value={draft.minText} onChange={(event) => setDraft((current) => ({ ...current, minText: cleanNaira(event.target.value) }))} className="px-3.5 tabular-nums" />
                </div>
                <div className="flex min-w-0 flex-col gap-1.5">
                  <Label htmlFor={`${id}-max`}>Highest (₦)</Label>
                  <Input id={`${id}-max`} inputMode="numeric" autoComplete="off" placeholder="No maximum" value={draft.maxText} onChange={(event) => setDraft((current) => ({ ...current, maxText: cleanNaira(event.target.value) }))} className="px-3.5 tabular-nums" />
                </div>
              </div>
              {hint ? <p className="mt-2 text-sm text-muted">{hint}</p> : null}
            </fieldset>

            <fieldset className="min-w-0">
              <legend className="mb-2 text-sm font-semibold text-espresso">Show only</legend>
              <div className="grid gap-0.5">
                {TOGGLES.map((toggle) => (
                  <div key={toggle.key} className="flex min-h-11 items-center gap-3 px-1">
                    <Checkbox id={`${id}-${toggle.key}`} checked={draft[toggle.key]} onCheckedChange={(checked) => setDraft((current) => toggled(current, toggle.key, checked === true))} />
                    <Label htmlFor={`${id}-${toggle.key}`} className="cursor-pointer text-base font-normal">
                      {toggle.label}
                    </Label>
                  </div>
                ))}
              </div>
            </fieldset>
          </SheetBody>
          <SheetFooter className="2xs:flex-row">
            <Button variant="secondary" onClick={() => setDraft(EMPTY_DRAFT)} className="2xs:flex-1">
              Reset
            </Button>
            <Button onClick={apply} className="2xs:flex-1">
              Show results
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </>
  );
}

// ─────────────────────────────── Chips (below lg) ───────────────────────────────

function ActiveChips({ className }: { className?: string }) {
  const { params, update } = useShopNav();
  const chips: { key: string; label: string; remove: () => void }[] = [];
  if (params.sort) chips.push({ key: "sort", label: `Sorted: ${SORT_LABELS[params.sort].toLowerCase()}`, remove: () => update({ sort: null }) });
  const price = priceFilterLabel(params);
  if (price) chips.push({ key: "price", label: price, remove: () => update({ min: null, max: null }) });
  for (const toggle of TOGGLES) if (params[toggle.key]) chips.push({ key: toggle.key, label: toggle.label, remove: () => update(toggled({}, toggle.key, false)) });
  if (chips.length === 0) return null;

  return (
    <div className={cn("min-w-0", className)}>
      <ul aria-label="Filters in use" className="flex min-w-0 flex-wrap gap-2">
        {chips.map((chip) => (
          <li key={chip.key} className="min-w-0 max-w-full">
            <button
              type="button"
              onClick={chip.remove}
              aria-label={`Remove filter: ${chip.label}`}
              className="inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-full border border-line-strong bg-white py-1.5 pr-3 pl-4 text-left text-sm font-medium text-espresso transition-colors duration-150 ease-brand hover:border-espresso"
            >
              <span className="min-w-0 break-anywhere">{chip.label}</span>
              <X aria-hidden="true" className="size-4 shrink-0 text-cocoa" />
            </button>
          </li>
        ))}
        {chips.length > 1 ? (
          <li>
            <Button variant="ghost" onClick={() => update({ sort: null, min: null, max: null, bestseller: false, isNew: false, available: false })}>
              Clear all
            </Button>
          </li>
        ) : null}
      </ul>
    </div>
  );
}
