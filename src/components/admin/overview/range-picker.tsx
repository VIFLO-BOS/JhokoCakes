"use client";

import { CalendarRange } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useId, useState, useTransition, type FormEvent } from "react";
import { RANGE_LABELS, RANGE_PRESETS, type RangePreset } from "@/modules/analytics/params";
import { LinkTabs } from "@/components/admin/catalog/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface RangePickerProps {
  preset: RangePreset;
  fromKey: string;
  toKey: string;
  /** Today in Lagos, the latest date a custom range may end. */
  today: string;
  /** Longest custom range in days. */
  maxDays: number;
}

/** Report period for the overview: presets as links, and a custom pair of dates. Everything lives in the address. */
export function RangePicker({ preset, fromKey, toKey, today, maxDays }: RangePickerProps) {
  const id = useId();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [customOpen, setCustomOpen] = useState(preset === "custom");
  const [from, setFrom] = useState(fromKey);
  const [to, setTo] = useState(toKey);
  const [error, setError] = useState<string | null>(null);

  const hrefFor = (value: RangePreset) => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("from");
    params.delete("to");
    params.delete("denied");
    if (value === "7d") params.delete("range");
    else params.set("range", value);
    const query = params.toString();
    return query ? `${pathname}?${query}` : pathname;
  };

  const apply = (event: FormEvent) => {
    event.preventDefault();
    if (!from || !to) {
      setError("Choose both dates.");
      return;
    }
    if (from > to) {
      setError("The first date must be on or before the last.");
      return;
    }
    const days = Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;
    if (days > maxDays) {
      setError(`Choose a period of ${maxDays} days or fewer.`);
      return;
    }
    setError(null);
    const params = new URLSearchParams(searchParams.toString());
    params.set("range", "custom");
    params.set("from", from);
    params.set("to", to);
    params.delete("denied");
    startTransition(() => router.replace(`${pathname}?${params.toString()}`, { scroll: false }));
  };

  const presets = RANGE_PRESETS.filter((value) => value !== "custom");

  return (
    <div className="grid min-w-0 gap-3" aria-busy={pending || undefined}>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <LinkTabs label="Report period" tabs={presets.map((value) => ({ href: hrefFor(value), label: RANGE_LABELS[value], active: preset === value }))} />
        <Button variant={preset === "custom" ? "primary" : "ghost"} size="sm" aria-expanded={customOpen} aria-controls={`${id}-custom`} onClick={() => setCustomOpen((open) => !open)} className="min-h-11">
          <CalendarRange aria-hidden="true" />
          Custom dates
        </Button>
      </div>
      {customOpen ? (
        <form id={`${id}-custom`} onSubmit={apply} noValidate className="grid min-w-0 gap-2 rounded-panel border border-line bg-white p-3 sm:max-w-xl">
          <div className="grid min-w-0 gap-3 2xs:grid-cols-2">
            <div className="grid min-w-0 gap-1.5">
              <Label htmlFor={`${id}-from`}>From</Label>
              <Input id={`${id}-from`} type="date" value={from} max={to || today} onChange={(event) => setFrom(event.target.value)} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} />
            </div>
            <div className="grid min-w-0 gap-1.5">
              <Label htmlFor={`${id}-to`}>To</Label>
              <Input id={`${id}-to`} type="date" value={to} min={from || undefined} max={today} onChange={(event) => setTo(event.target.value)} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} />
            </div>
          </div>
          {error ? (
            <p id={`${id}-error`} role="alert" className="text-sm font-medium text-danger">
              {error}
            </p>
          ) : null}
          <div className="flex min-w-0 flex-col gap-2 2xs:flex-row">
            <Button type="submit" size="sm" loading={pending} className="min-h-11">
              Show this period
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
