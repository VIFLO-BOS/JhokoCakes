import type { Metadata } from "next";
import { requireUser } from "@/server/auth/session";
import { hrefWith, readPage, type SearchParams } from "@/modules/analytics/params";
import { listOrdersForCustomer } from "@/modules/orders";
import { ACCOUNT_NOTE, AccountHeader } from "@/components/account/account-header";
import { CustomerOrdersTable } from "@/components/account/customer-orders-table";
import { Pagination } from "@/components/data/pagination";

export const metadata: Metadata = { title: "Orders" };

const PAGE_SIZE = 10;

/** Every order on the account, newest first. The page number lives in the address. */
export default async function AccountOrdersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await requireUser("/account/orders");
  const page = readPage(await searchParams);
  const result = await listOrdersForCustomer(user.id, { page, pageSize: PAGE_SIZE });

  return (
    <div className="min-w-0">
      <AccountHeader title="Your orders" lead="Open an order to follow its progress, pay what is due, see its payments, order it again or review what you had." />
      {result.total > 0 ? (
        <p className={`${ACCOUNT_NOTE} mb-4`} aria-live="polite">
          {result.total.toLocaleString("en-NG")} {result.total === 1 ? "order" : "orders"}
          {result.pageCount > 1 ? `, page ${Math.min(page, result.pageCount)} of ${result.pageCount}` : ""}
        </p>
      ) : null}
      <CustomerOrdersTable rows={result.items} emptyPage={result.total > 0} />
      <Pagination className="mt-6" page={result.page} pageCount={result.pageCount} makeHref={(next) => hrefWith("/account/orders", { page: next })} />
    </div>
  );
}
