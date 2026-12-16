"use client";

import { FilterSelect } from "@/components/data/filter-select";
import { SearchInput } from "@/components/data/search-input";

const TRACKING_OPTIONS = [
  { value: "stocked", label: "Counted in stock" },
  { value: "untracked", label: "Not counted" },
];

/** Search, and on the full list whether stock is counted. Everything lives in the address. */
export function InventoryFilters({ showTracking }: { showTracking: boolean }) {
  return (
    <div className={showTracking ? "grid min-w-0 gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] sm:items-end" : "grid min-w-0"}>
      <div className="flex min-w-0 flex-col gap-1.5">
        <span className="text-sm font-medium text-espresso" aria-hidden="true">
          Search
        </span>
        <SearchInput placeholder="Search by product, size or SKU" />
      </div>
      {showTracking ? <FilterSelect paramName="track" label="Stock counting" options={TRACKING_OPTIONS} allLabel="All products" /> : null}
    </div>
  );
}
