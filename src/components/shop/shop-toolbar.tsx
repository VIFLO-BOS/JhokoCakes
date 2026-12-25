"use client";

import { Check, Search, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { cn } from "@/lib/utils";
import { SORT_LABELS, SORT_OPTIONS } from "@/modules/catalog/types";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { PillButton } from "@/components/noir/pill-button";
import { isFiltered, priceFilterLabel, priceRangeHint, type ShopParams } from "@/components/shop/params";
import { useShopNav } from "@/components/shop/shop-nav";

/**
 * Search, sort, price range and "show only" filters (ARCHITECTURE §15.3, §17).
 *
 * The search box and the "show only" pills are on the page at every width and apply at once.
 * From 810px (where the site leaves its phone layout) the sort order and the price range sit
 * beside them. Below that they move into a bottom sheet with an "apply" bar, opened from the
 * first pill of the row, and whichever of the two is in force shows as a removable chip.
 */

type PriceRange = { min: number; max: number };

const SEARCH_DEBOUNCE_MS = 350;

const TOGGLES = [
  { key: "bestseller", label: "Best sellers" },
  { key: "isNew", label: "New" },
  { key: "available", label: "Available now" },
] as const satisfies readonly { key: keyof ShopParams; label: string }[];

type ToggleKey = (typeof TOGGLES)[number]["key"];

/** A form control on the dark page: a sunken well, a border that passes 3:1, 12px corners, 16px text, 48px high. */
const FIELD = "h-12 rounded-control border-hair-35 bg-noir-sunken text-fg placeholder:text-fg-60 not-disabled:hover:border-fg-60 focus:border-gold-bright";

/** A quiet 44px pill: the shape of every filter. `PILL_ON` is a filter in force (it also carries a tick, so the state never rests on colour). */
const PILL = "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-base tracking-[-0.01em] whitespace-nowrap transition-colors duration-200";
const PILL_OFF = "border-hair-16 bg-hair-05 text-fg-80 hover:border-gold-shade hover:text-fg";
const PILL_ON = "border-hair-gold bg-noir-tile font-medium text-fg";

/** One "show only" choice as a change to the filters. */
function toggled(key: ToggleKey, value: boolean): Partial<ShopParams> {
  const next: Partial<Record<ToggleKey, boolean>> = {};
  next[key] = value;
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

export function ShopToolbar({ priceRange, searchLabel }: { priceRange: PriceRange; searchLabel: string }) {
  return (
    <div className="grid min-w-0 gap-4">
      <div className="flex min-w-0 flex-col gap-3 min-[50.625rem]:flex-row min-[50.625rem]:items-center min-[50.625rem]:gap-6">
        <ShopSearch label={searchLabel} className="min-[50.625rem]:flex-1" />
        <SortSelect className="hidden min-[50.625rem]:flex" />
      </div>
      <div className="flex min-w-0 flex-col gap-4 min-[67.5rem]:flex-row min-[67.5rem]:items-center min-[67.5rem]:justify-between min-[67.5rem]:gap-8">
        <FilterPills priceRange={priceRange} />
        <PriceForm className="hidden min-[50.625rem]:block" />
      </div>
      <ActiveChips className="min-[50.625rem]:hidden" />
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
      <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-fg-60">
        {pending ? <Spinner className="size-4" label="Updating results" /> : <Search aria-hidden="true" className="size-4" strokeWidth={1.75} />}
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
        className={cn(FIELD, "pr-12 pl-11 [&::-webkit-search-cancel-button]:appearance-none")}
      />
      {text ? (
        <button type="button" aria-label="Clear search" onClick={() => setText("")} className="absolute top-0 right-0 inline-flex size-12 items-center justify-center rounded-control text-fg-60 transition-colors duration-200 hover:text-fg">
          <X aria-hidden="true" className="size-4" strokeWidth={1.75} />
        </button>
      ) : null}
    </form>
  );
}

// ─────────────────────────────── Sort (from 810px) ───────────────────────────────

function SortSelect({ className }: { className?: string }) {
  const id = useId();
  const { params, update } = useShopNav();
  return (
    <div className={cn("min-w-0 shrink-0 items-center gap-3", className)}>
      <label htmlFor={id} className="whitespace-nowrap text-fg-80">
        Sort by
      </label>
      <NativeSelect
        id={id}
        value={params.sort ?? "featured"}
        onChange={(event) => update({ sort: event.target.value === "featured" ? null : (event.target.value as ShopParams["sort"]) })}
        wrapperClassName="w-56"
        className={cn(FIELD, "pl-4")}
      >
        {SORT_OPTIONS.map((option) => (
          <option key={option} value={option}>
            {SORT_LABELS[option]}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}

// ─────────────────────────────── Show only (every width) ───────────────────────────────

/**
 * The row of filter pills. On a phone it runs to both edges of the screen and scrolls sideways
 * inside itself (the negative margin is exactly the page gutter, so the page never moves); its
 * first pill there opens the sort and price sheet. "Clear all" joins the row once anything
 * narrows or reorders the listing.
 */
function FilterPills({ priceRange }: { priceRange: PriceRange }) {
  const labelId = useId();
  const { params, update, reset } = useShopNav();
  return (
    <div role="group" aria-labelledby={labelId} className="scroll-x -my-1.5 min-w-0 items-center gap-2 py-1.5 max-[50.5625rem]:-mx-(--gutter) max-[50.5625rem]:scroll-px-(--gutter) max-[50.5625rem]:px-(--gutter)">
      <SortPriceSheet priceRange={priceRange} className="min-[50.625rem]:hidden" />
      <span id={labelId} className="shrink-0 pr-1 whitespace-nowrap text-fg-60 max-[50.5625rem]:sr-only">
        Show only
      </span>
      {TOGGLES.map((toggle) => {
        const on = params[toggle.key];
        return (
          <button key={toggle.key} type="button" aria-pressed={on} onClick={() => update(toggled(toggle.key, !on))} className={cn(PILL, "snap-start", on ? PILL_ON : PILL_OFF)}>
            {on ? <Check aria-hidden="true" className="size-4 shrink-0 text-gold-bright" strokeWidth={2.25} /> : null}
            {toggle.label}
          </button>
        );
      })}
      {isFiltered(params) ? (
        <button type="button" onClick={reset} className={cn(PILL, "snap-start border-transparent text-fg-80 hover:bg-hair-10 hover:text-fg")}>
          <X aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.75} />
          Clear all
        </button>
      ) : null}
    </div>
  );
}

// ─────────────────────────────── Price (from 810px) ───────────────────────────────

function PriceInput({ id, label, value, onChange, placeholder }: { id: string; label: string; value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <div className="relative min-w-0 flex-1">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-fg-60">
        ₦
      </span>
      <Input id={id} inputMode="numeric" autoComplete="off" placeholder={placeholder} value={value} onChange={(event) => onChange(cleanNaira(event.target.value))} className={cn(FIELD, "pr-3 pl-9 tabular-nums")} />
    </div>
  );
}

function PriceForm({ className }: { className?: string }) {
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
    <form onSubmit={onSubmit} className={cn("min-w-0 shrink-0", className)}>
      <div role="group" aria-labelledby={`${id}-label`} className="flex min-w-0 items-center gap-3">
        <span id={`${id}-label`} className="shrink-0 whitespace-nowrap text-fg-60">
          Starting price
        </span>
        <div className="flex w-[17rem] min-w-0 items-center gap-2">
          <PriceInput id={`${id}-min`} label="Lowest starting price, in naira" placeholder="Min" value={minText} onChange={setMinText} />
          <span aria-hidden="true" className="text-fg-60">
            to
          </span>
          <PriceInput id={`${id}-max`} label="Highest starting price, in naira" placeholder="Max" value={maxText} onChange={setMaxText} />
        </div>
        <PillButton type="submit" variant="ghost" full={false} className="shrink-0">
          Apply
        </PillButton>
      </div>
    </form>
  );
}

// ─────────────────────────────── Sort and price sheet (below 810px) ───────────────────────────────

type Draft = { sort: ShopParams["sort"]; minText: string; maxText: string };

function draftFrom(params: ShopParams): Draft {
  return { sort: params.sort, minText: params.min?.toString() ?? "", maxText: params.max?.toString() ?? "" };
}

const EMPTY_DRAFT: Draft = { sort: null, minText: "", maxText: "" };

function SortPriceSheet({ priceRange, className }: { priceRange: PriceRange; className?: string }) {
  const id = useId();
  const { params, update } = useShopNav();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(() => draftFrom(params));
  const count = (params.sort ? 1 : 0) + (params.min !== null || params.max !== null ? 1 : 0);
  const hint = priceRangeHint(priceRange);

  const openSheet = () => {
    setDraft(draftFrom(params));
    setOpen(true);
  };

  const apply = () => {
    update({ sort: draft.sort, ...readPricePair(draft.minText, draft.maxText) });
    setOpen(false);
  };

  return (
    <>
      <button type="button" onClick={openSheet} aria-haspopup="dialog" aria-expanded={open} className={cn(PILL, "snap-start gap-2", count > 0 ? PILL_ON : PILL_OFF, className)}>
        <SlidersHorizontal aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.75} />
        Sort and price
        {count > 0 ? (
          <span className="grid h-6 min-w-6 place-items-center rounded-full border border-hair-gold px-1.5 text-sm leading-none text-gold-light tabular-nums">
            {count}
            <span className="sr-only"> in use</span>
          </span>
        ) : null}
      </button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="border-t border-hair-10 bg-noir-raised text-fg-80">
          <SheetHeader className="border-hair-10">
            <SheetTitle className="text-fg">Sort and price</SheetTitle>
            <SheetDescription className="text-base text-fg-60">Your choices apply when you show the results.</SheetDescription>
          </SheetHeader>
          <SheetBody className="flex flex-col gap-8">
            <fieldset className="min-w-0">
              <legend className="mb-2 font-medium text-fg">Sort by</legend>
              <div className="grid gap-0.5">
                {SORT_OPTIONS.map((option) => {
                  const value = option === "featured" ? null : option;
                  return (
                    <label key={option} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-control px-1 text-base text-fg-80 has-checked:text-fg">
                      <input type="radio" name={`${id}-sort`} checked={draft.sort === value} onChange={() => setDraft((current) => ({ ...current, sort: value }))} className="size-5 shrink-0 accent-gold-bright" />
                      {SORT_LABELS[option]}
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="min-w-0">
              <legend className="mb-2 font-medium text-fg">Starting price</legend>
              <div className="grid grid-cols-1 gap-3 2xs:grid-cols-2">
                <div className="flex min-w-0 flex-col gap-1.5">
                  <label htmlFor={`${id}-min`} className="text-fg-80">
                    Lowest (₦)
                  </label>
                  <Input id={`${id}-min`} inputMode="numeric" autoComplete="off" placeholder="No minimum" value={draft.minText} onChange={(event) => setDraft((current) => ({ ...current, minText: cleanNaira(event.target.value) }))} className={cn(FIELD, "px-4 tabular-nums")} />
                </div>
                <div className="flex min-w-0 flex-col gap-1.5">
                  <label htmlFor={`${id}-max`} className="text-fg-80">
                    Highest (₦)
                  </label>
                  <Input id={`${id}-max`} inputMode="numeric" autoComplete="off" placeholder="No maximum" value={draft.maxText} onChange={(event) => setDraft((current) => ({ ...current, maxText: cleanNaira(event.target.value) }))} className={cn(FIELD, "px-4 tabular-nums")} />
                </div>
              </div>
              {hint ? <p className="mt-3 text-sm text-fg-60">{hint}.</p> : null}
            </fieldset>
          </SheetBody>
          <SheetFooter className="border-hair-10 2xs:flex-row">
            <PillButton variant="ghost" full="always" onClick={() => setDraft(EMPTY_DRAFT)} className="2xs:flex-1">
              Reset
            </PillButton>
            <PillButton arrow={false} full="always" onClick={apply} className="2xs:flex-1">
              Show results
            </PillButton>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </>
  );
}

// ─────────────────────────────── Chips (below 810px) ───────────────────────────────

/** The sort order and price range in force, each removable. The "show only" pills show their own state. */
function ActiveChips({ className }: { className?: string }) {
  const { params, update } = useShopNav();
  const chips: { key: string; label: string; remove: () => void }[] = [];
  if (params.sort) chips.push({ key: "sort", label: `Sorted: ${SORT_LABELS[params.sort].toLowerCase()}`, remove: () => update({ sort: null }) });
  const price = priceFilterLabel(params);
  if (price) chips.push({ key: "price", label: price, remove: () => update({ min: null, max: null }) });
  if (chips.length === 0) return null;

  return (
    <ul aria-label="Sort and price in use" className={cn("flex min-w-0 flex-wrap gap-2", className)}>
      {chips.map((chip) => (
        <li key={chip.key} className="max-w-full min-w-0">
          <button
            type="button"
            onClick={chip.remove}
            aria-label={`Remove: ${chip.label}`}
            className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border border-hair-gold bg-noir-tile py-1.5 pr-3 pl-4 text-left text-base tracking-[-0.01em] text-fg transition-colors duration-200 hover:border-gold-shade"
          >
            <span className="min-w-0 break-anywhere">{chip.label}</span>
            <X aria-hidden="true" className="size-4 shrink-0 text-fg-60" strokeWidth={1.75} />
          </button>
        </li>
      ))}
    </ul>
  );
}
