"use client";

import { X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useId, useOptimistic, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export interface DateRangeFilterProps {
  /** Legend for the pair, e.g. "Scheduled for". */
  legend: string;
  fromParam?: string;
  toParam?: string;
  className?: string;
}

/**
 * Two date inputs bound to URL parameters ("YYYY-MM-DD", Lagos calendar dates). Changing either
 * replaces the address and returns the list to its first page.
 */
export function DateRangeFilter({ legend, fromParam = "from", toParam = "to", className }: DateRangeFilterProps) {
  const id = useId();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [values, setValues] = useOptimistic({ from: searchParams.get(fromParam) ?? "", to: searchParams.get(toParam) ?? "" });

  const write = (next: { from: string; to: string }) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of [
      [fromParam, next.from],
      [toParam, next.to],
    ] as const) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    params.delete("page");
    const query = params.toString();
    startTransition(() => {
      setValues(next);
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    });
  };

  return (
    <fieldset className={cn("min-w-0", className)} aria-busy={pending || undefined}>
      <legend className="mb-1.5 text-sm leading-snug font-medium text-espresso">{legend}</legend>
      <div className="flex min-w-0 flex-col gap-2 2xs:flex-row 2xs:items-center">
        <div className="min-w-0 flex-1">
          <Label htmlFor={`${id}-from`} className="sr-only">
            {legend}: from
          </Label>
          <Input id={`${id}-from`} type="date" value={values.from} max={values.to || undefined} onChange={(event) => write({ ...values, from: event.target.value })} />
        </div>
        <span aria-hidden="true" className="hidden text-muted 2xs:inline">
          to
        </span>
        <div className="min-w-0 flex-1">
          <Label htmlFor={`${id}-to`} className="sr-only">
            {legend}: to
          </Label>
          <Input id={`${id}-to`} type="date" value={values.to} min={values.from || undefined} onChange={(event) => write({ ...values, to: event.target.value })} />
        </div>
        {values.from || values.to ? (
          <Button variant="ghost" size="icon" aria-label={`Clear ${legend.toLowerCase()} dates`} onClick={() => write({ from: "", to: "" })} className="self-end 2xs:self-auto">
            <X aria-hidden="true" />
          </Button>
        ) : null}
      </div>
    </fieldset>
  );
}
