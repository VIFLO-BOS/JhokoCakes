"use client";

import { FilterSelect } from "@/components/data/filter-select";
import { SearchInput } from "@/components/data/search-input";
import { statusLabel } from "@/components/data/status-badge";
import { DateRangeFilter } from "@/components/admin/orders/date-range-filter";
import { PROVIDER_LABELS } from "@/components/admin/payments/labels";

const STATUSES = ["SUCCEEDED", "NEEDS_REVIEW", "PENDING", "INITIATED", "FAILED", "ABANDONED", "EXPIRED", "NOT_REQUIRED"] as const;
const STATUS_OPTIONS = STATUSES.map((value) => ({ value, label: statusLabel("payment", value) }));
const PROVIDER_OPTIONS = (["PAYSTACK", "MANUAL", "NONE"] as const).map((value) => ({ value, label: PROVIDER_LABELS[value] }));

/** Search, status, provider and paid dates for the payment list. Everything lives in the address. */
export function PaymentFilters() {
  return (
    <div className="grid min-w-0 gap-4">
      <SearchInput placeholder="Search by payment reference or order number" />
      <div className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-[repeat(2,minmax(0,1fr))_minmax(0,1.6fr)]">
        <FilterSelect paramName="status" label="Status" options={STATUS_OPTIONS} allLabel="Any status" />
        <FilterSelect paramName="provider" label="Provider" options={PROVIDER_OPTIONS} allLabel="Any provider" />
        <DateRangeFilter legend="Paid between" className="sm:col-span-2 xl:col-span-1" />
      </div>
    </div>
  );
}
