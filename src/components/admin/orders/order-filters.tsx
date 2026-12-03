"use client";

import { FilterSelect } from "@/components/data/filter-select";
import { SearchInput } from "@/components/data/search-input";
import { DateRangeFilter } from "@/components/admin/orders/date-range-filter";

const PAYMENT_OPTIONS = [
  { value: "UNPAID", label: "Unpaid" },
  { value: "PARTIALLY_PAID", label: "Part paid" },
  { value: "PAID", label: "Paid" },
  { value: "PARTIALLY_REFUNDED", label: "Part refunded" },
  { value: "REFUNDED", label: "Refunded" },
];

const METHOD_OPTIONS = [
  { value: "DELIVERY", label: "Delivery" },
  { value: "PICKUP", label: "Pickup" },
];

const SORT_OPTIONS = [
  { value: "oldest", label: "Oldest first" },
  { value: "scheduled-asc", label: "Scheduled soonest" },
  { value: "scheduled-desc", label: "Scheduled latest" },
  { value: "total-desc", label: "Highest total" },
];

/** Search, payment, method, scheduled dates and sort for the order list. Everything lives in the address. */
export function OrderFilters() {
  return (
    <div className="grid min-w-0 gap-4">
      <SearchInput placeholder="Search by order number, name, email or phone" />
      <div className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,1.6fr)]">
        <FilterSelect paramName="payment" label="Payment" options={PAYMENT_OPTIONS} allLabel="Any payment status" />
        <FilterSelect paramName="method" label="Fulfilment" options={METHOD_OPTIONS} allLabel="Delivery and pickup" />
        <FilterSelect paramName="sort" label="Sort" options={SORT_OPTIONS} allLabel="Newest first" />
        <DateRangeFilter legend="Scheduled for" />
      </div>
    </div>
  );
}
