import type { Metadata } from "next";
import { requireStaff } from "@/server/auth/session";
import { hrefWith, readEnum, readPage, readParam, type SearchParams } from "@/modules/analytics";
import { CUSTOMER_SORTS, listCustomersForStaff } from "@/modules/customers/staff";
import { PageHeader } from "@/components/data/page-header";
import { Pagination } from "@/components/data/pagination";
import { CustomerFilters } from "@/components/admin/customers/customer-filters";
import { CustomersTable } from "@/components/admin/customers/customers-table";

export const metadata: Metadata = { title: "Customers" };

export default async function AdminCustomersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireStaff("customer:read", "/admin/customers");
  const params = await searchParams;
  const q = readParam(params, "q");
  const sort = readEnum(params, "sort", CUSTOMER_SORTS);
  const page = readPage(params);

  const result = await listCustomersForStaff({ query: q, sort, page });
  const base = { q, sort };

  return (
    <div className="min-w-0">
      <PageHeader title="Customers" description="Everyone who has created a customer account. Guest checkouts have no account and appear only on their orders." />

      <div className="grid min-w-0 gap-5">
        <CustomerFilters />
        <p className="text-sm text-muted" aria-live="polite">
          {result.total === 0 ? "No customers" : `${result.total.toLocaleString("en-NG")} ${result.total === 1 ? "customer" : "customers"}`}
          {q ? " matching the search" : ""}
        </p>
        <CustomersTable rows={result.items} searched={Boolean(q)} />
        <p className="text-sm text-muted">
          Paid orders count orders with money received. Spent is the money received on those orders, less refunds. Last order is the most recent order placed, paid or not. Phone is from the
          customer&apos;s profile, or else their latest order.
        </p>
        <Pagination page={result.page} pageCount={result.pageCount} makeHref={(next) => hrefWith("/admin/customers", { ...base, page: next })} />
      </div>
    </div>
  );
}
