"use client";

import { FilterSelect, type FilterOption } from "@/components/data/filter-select";
import { SearchInput } from "@/components/data/search-input";
import type { InquirySort } from "@/modules/custom-orders/staff-queries";

const SORT_OPTIONS: { value: Exclude<InquirySort, "newest">; label: string }[] = [
  { value: "event-soonest", label: "Event date, soonest first" },
  { value: "event-latest", label: "Event date, latest first" },
  { value: "updated", label: "Recently updated" },
  { value: "oldest", label: "Oldest request first" },
];

export interface InquiryFiltersProps {
  /** Staff who have requests assigned to them, plus the viewer. */
  assignees: readonly { id: string; name: string }[];
  viewerId: string;
}

/** Search, assignee and sort for the custom request list. Everything lives in the address. */
export function InquiryFilters({ assignees, viewerId }: InquiryFiltersProps) {
  const others = assignees.filter((person) => person.id !== viewerId);
  const assigneeOptions: FilterOption[] = [{ value: viewerId, label: "Assigned to me" }, { value: "unassigned", label: "Unassigned" }, ...others.map((person) => ({ value: person.id, label: person.name }))];

  return (
    <div className="grid min-w-0 gap-4">
      <SearchInput placeholder="Search by reference, name, email or phone" />
      <div className="grid min-w-0 gap-4 sm:grid-cols-2 xl:max-w-3xl">
        <FilterSelect paramName="assignee" label="Assigned to" options={assigneeOptions} allLabel="Anyone" />
        <FilterSelect paramName="sort" label="Sort" options={SORT_OPTIONS} allLabel="Newest request first" />
      </div>
    </div>
  );
}
