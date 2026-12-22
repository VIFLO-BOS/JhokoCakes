import type { Metadata } from "next";
import { requireUser } from "@/server/auth/session";
import { listPaymentsForCustomer } from "@/modules/account/queries";
import { hrefWith, readPage, type SearchParams } from "@/modules/analytics/params";
import { ACCOUNT_NOTE, AccountHeader } from "@/components/account/account-header";
import { PaymentsTable } from "@/components/account/payments-table";
import { Pagination } from "@/components/data/pagination";

export const metadata: Metadata = { title: "Payments" };

const PAGE_SIZE = 15;
/** The most the payments query returns. */
const HISTORY_LIMIT = 200;

/** Every payment made on the account's orders, newest first, with refunds. The page lives in the address. */
export default async function AccountPaymentsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await requireUser("/account/payments");
  const requested = readPage(await searchParams);
  const payments = await listPaymentsForCustomer(user.id, HISTORY_LIMIT);
  const pageCount = Math.max(1, Math.ceil(payments.length / PAGE_SIZE));
  const page = Math.min(requested, pageCount);
  const rows = payments.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="min-w-0">
      <AccountHeader title="Payments" lead="Payments you have made for your orders, and any refunds. Open one to see its order." />
      {payments.length ? (
        <p className={`${ACCOUNT_NOTE} mb-4`}>
          {payments.length >= HISTORY_LIMIT ? `Your latest ${HISTORY_LIMIT} payments` : `${payments.length.toLocaleString("en-NG")} ${payments.length === 1 ? "payment" : "payments"}`}
          {pageCount > 1 ? `, page ${page} of ${pageCount}` : ""}
        </p>
      ) : null}
      <PaymentsTable rows={rows} />
      <Pagination className="mt-6" page={page} pageCount={pageCount} makeHref={(next) => hrefWith("/account/payments", { page: next })} />
    </div>
  );
}
