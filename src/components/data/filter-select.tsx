"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useId, useOptimistic, useTransition } from "react";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";

export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterSelectProps {
  /** The URL search parameter this select reads and writes. */
  paramName: string;
  label: string;
  options: readonly FilterOption[];
  /** Wording of the choice that removes the filter. */
  allLabel?: string;
  className?: string;
}

/** A labelled select bound to a URL parameter. Choosing a value replaces the address and drops `page`. */
export function FilterSelect({ paramName, label, options, allLabel = "All", className }: FilterSelectProps) {
  const id = useId();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useOptimistic(searchParams.get(paramName) ?? "");

  const choose = (value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(paramName, value);
    else params.delete(paramName);
    params.delete("page");
    const query = params.toString();
    startTransition(() => {
      setSelected(value);
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    });
  };

  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      <NativeSelect id={id} value={selected} aria-busy={pending || undefined} onChange={(event) => choose(event.target.value)}>
        <option value="">{allLabel}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}
