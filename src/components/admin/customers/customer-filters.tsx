"use client";

import { FilterSelect } from "@/components/data/filter-select";
import { SearchInput } from "@/components/data/search-input";

const SORT_OPTIONS = [
  { value: "oldest", label: "Joined earliest" },
  { value: "name", label: "Name, A to Z" },
  { value: "recent", label: "Ordered most recently" },
  { value: "orders", label: "Most paid orders" },
  { value: "spent", label: "Spent the most" },
];

/** Search and sort for the customer list. Everything lives in the address. */
export function CustomerFilters() {
  return (
    <div className="grid min-w-0 gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] md:items-end">
      <SearchInput placeholder="Search by name, email or phone" />
      <FilterSelect paramName="sort" label="Sort" options={SORT_OPTIONS} allLabel="Joined most recently" />
    </div>
  );
}
