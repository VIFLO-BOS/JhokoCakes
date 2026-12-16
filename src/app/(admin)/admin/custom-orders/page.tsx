import type { Metadata } from "next";
import { dateKeyAt } from "@/lib/dates";
import { pluralise } from "@/lib/utils";
import { requireStaff } from "@/server/auth/session";
import { hrefWith, readEnum, readPage, readParam, type SearchParams } from "@/modules/analytics";
import { INQUIRY_STATUSES, OPEN_INQUIRY_STATUSES, countInquiriesByStatus, type InquiryStatus } from "@/modules/custom-orders";
import { INQUIRY_SORTS, listInquiriesForStaffSorted, listInquiryAssignees } from "@/modules/custom-orders/staff-queries";
import { PageHeader } from "@/components/data/page-header";
import { Pagination } from "@/components/data/pagination";
import { statusLabel } from "@/components/data/status-badge";
import { LinkTabs } from "@/components/admin/catalog/shared";
import { InquiriesTable } from "@/components/admin/custom-orders/inquiries-table";
import { InquiryFilters } from "@/components/admin/custom-orders/inquiry-filters";

export const metadata: Metadata = { title: "Custom orders" };

const TABS = ["open", ...INQUIRY_STATUSES, "all"] as const;
type Tab = (typeof TABS)[number];

/** Statuses whose tab shows a count: the ones that still need someone to act. */
const COUNTED: readonly InquiryStatus[] = OPEN_INQUIRY_STATUSES;

export default async function AdminCustomOrdersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await requireStaff("inquiry:read", "/admin/custom-orders");
  const params = await searchParams;
  const tab: Tab = readEnum(params, "status", TABS) ?? "open";
  const q = readParam(params, "q");
  const assignee = readParam(params, "assignee");
  const sort = readEnum(params, "sort", INQUIRY_SORTS);
  const page = readPage(params);

  const [result, counts, assignees] = await Promise.all([
    listInquiriesForStaffSorted({ status: tab, query: q, assignedTo: assignee || undefined, sort, page }),
    countInquiriesByStatus(),
    listInquiryAssignees(),
  ]);

  const base = { q, assignee, sort };
  const openCount = OPEN_INQUIRY_STATUSES.reduce((total, status) => total + counts[status], 0);
  const tabLabel = (value: Tab) => (value === "open" ? "Open" : value === "all" ? "All" : statusLabel("inquiry", value));
  const tabCount = (value: Tab) => (value === "open" ? openCount : value === "all" ? undefined : COUNTED.includes(value) ? counts[value] : undefined);
  const filtered = Boolean(q || assignee);

  return (
    <div className="min-w-0">
      <PageHeader title="Custom orders" description="Requests from the Custom Order Studio. Open means still in progress: new, being reviewed, waiting for the customer, quoted or accepted." />

      <div className="grid min-w-0 gap-5">
        <LinkTabs
          label="Request status"
          tabs={TABS.map((value) => ({ href: hrefWith("/admin/custom-orders", { ...base, status: value === "open" ? undefined : value }), label: tabLabel(value), active: value === tab, count: tabCount(value) }))}
        />
        <InquiryFilters assignees={assignees} viewerId={user.id} />
        <p className="text-sm text-muted" aria-live="polite">
          {result.total === 0 ? "No requests" : pluralise(result.total, "request")}
          {tab === "all" ? "" : ` · ${tabLabel(tab).toLowerCase()}`}
        </p>
        <InquiriesTable rows={result.items} today={dateKeyAt(new Date())} viewerId={user.id} filtered={filtered || tab !== "open"} />
        <Pagination page={result.page} pageCount={result.pageCount} makeHref={(next) => hrefWith("/admin/custom-orders", { ...base, status: tab === "open" ? undefined : tab, page: next })} />
      </div>
    </div>
  );
}
