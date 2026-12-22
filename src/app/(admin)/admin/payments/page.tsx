import type { Metadata } from "next";
import Link from "next/link";
import { Scale } from "lucide-react";
import { addDays, compareDateKeys, dateKeyAt, formatDateKey, instantOf } from "@/lib/dates";
import { requireStaff } from "@/server/auth/session";
import { hrefWith, readDateKey, readEnum, readPage, readParam, type SearchParams } from "@/modules/analytics";
import { PAYMENT_PROVIDERS, PAYMENT_STATUSES, countPaymentsNeedingAttention, listPaymentsForStaff, paymentTotals } from "@/modules/payments/queries";
import { paymentsConfigured } from "@/modules/payments";
import { Money } from "@/components/data/money";
import { PageHeader } from "@/components/data/page-header";
import { Pagination } from "@/components/data/pagination";
import { StatTile } from "@/components/data/stat-tile";
import { Alert } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { LinkTabs } from "@/components/admin/catalog/shared";
import { PaymentFilters } from "@/components/admin/payments/payment-filters";
import { PaymentsTable } from "@/components/admin/payments/payments-table";

export const metadata: Metadata = { title: "Payments" };

/** Totals cover the paid-date filter; with none set, the last 30 Lagos days. */
function totalsRange(from: string | undefined, to: string | undefined, today: string) {
  const end = to ?? today;
  let start = from ?? addDays(end, -29);
  if (compareDateKeys(start, end) > 0) start = end;
  const label = start === end ? formatDateKey(start, "medium") : `${formatDateKey(start, "medium")} to ${formatDateKey(end, "medium")}`;
  return { from: instantOf(start, 0), to: instantOf(addDays(end, 1), 0), label: from || to ? label : `Last 30 days (${label})` };
}

export default async function AdminPaymentsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireStaff("payment:read", "/admin/payments");
  const params = await searchParams;
  const filters = {
    q: readParam(params, "q"),
    status: readEnum(params, "status", PAYMENT_STATUSES),
    provider: readEnum(params, "provider", PAYMENT_PROVIDERS),
    from: readDateKey(params, "from"),
    to: readDateKey(params, "to"),
    attention: readParam(params, "attention") === "1",
  };
  const page = readPage(params);
  const today = dateKeyAt(new Date());
  const range = totalsRange(filters.from, filters.to, today);

  const [result, attentionCount, totals] = await Promise.all([
    listPaymentsForStaff({ status: filters.status, provider: filters.provider, attention: filters.attention, query: filters.q, paidFrom: filters.from, paidTo: filters.to, page }),
    countPaymentsNeedingAttention(),
    paymentTotals({ from: range.from, to: range.to }),
  ]);

  const base = { q: filters.q, status: filters.status, provider: filters.provider, from: filters.from, to: filters.to };
  const filtered = Boolean(filters.q || filters.status || filters.provider || filters.from || filters.to);
  const configured = paymentsConfigured();

  return (
    <div className="min-w-0">
      <PageHeader
        title="Payments"
        description="Every payment attempt on every order: online through Paystack, recorded by staff, or not needed."
        actions={
          <Link href="/admin/payments/reconciliation" className={buttonVariants({ variant: "secondary" })}>
            <Scale aria-hidden="true" />
            Reconciliation
          </Link>
        }
      />

      <div className="grid min-w-0 gap-5">
        {!configured ? (
          <Alert tone="warning" title="Online payments are not set up">
            Customers cannot pay at checkout and refunds of Paystack payments cannot be sent until a Paystack key is configured. Payments recorded by staff still work.
          </Alert>
        ) : null}

        <section aria-labelledby="payment-totals" className="grid min-w-0 gap-3">
          <div className="min-w-0">
            <h2 id="payment-totals" className="text-title">
              Money in and out
            </h2>
            <p className="mt-0.5 text-sm text-muted">
              {range.label}. Counted by when the money moved, across every provider; the status and search filters do not change these figures.
            </p>
          </div>
          <div className="grid min-w-0 gap-3 xs:grid-cols-2 xl:grid-cols-5">
            <StatTile label="Received" value={<Money amount={totals.received} />} hint={`${totals.count.toLocaleString("en-NG")} successful ${totals.count === 1 ? "payment" : "payments"} paid in these dates`} />
            <StatTile label="Provider fees" value={<Money amount={totals.fees} />} hint="Paystack fees on those payments" />
            <StatTile label="Refunded" value={<Money amount={totals.refunded} />} hint="Refunds completed in these dates" />
            <StatTile label="Net" value={<Money amount={totals.net} />} hint="Received, less fees and refunds" />
            <StatTile
              label="Held for review"
              value={<Money amount={totals.heldForReview} />}
              hint="Received but not credited yet"
              tone={totals.heldForReview > 0 ? "warning" : "neutral"}
              className="xs:col-span-2 xl:col-span-1"
            />
          </div>
        </section>

        <LinkTabs
          label="Payments to show"
          tabs={[
            { href: hrefWith("/admin/payments", base), label: "All payments", active: !filters.attention },
            { href: hrefWith("/admin/payments", { ...base, attention: 1 }), label: "Needs attention", active: filters.attention, count: attentionCount },
          ]}
        />
        {filters.attention ? <p className="text-sm text-cocoa">Payments held for review, and payments with money that should go back to the customer (overpaid, paid twice, or paid on a closed order).</p> : null}
        <PaymentFilters />
        <p className="text-sm text-muted" aria-live="polite">
          {result.total === 0 ? "No payments" : `${result.total.toLocaleString("en-NG")} ${result.total === 1 ? "payment" : "payments"}`}
          {filters.attention ? " needing attention" : ""}
          {filters.from || filters.to ? " · dates filter on when the money was paid" : ""}
        </p>
        <PaymentsTable rows={result.items} filtered={filtered} attention={filters.attention} />
        <Pagination page={result.page} pageCount={result.pageCount} makeHref={(next) => hrefWith("/admin/payments", { ...base, attention: filters.attention ? 1 : undefined, page: next })} />
      </div>
    </div>
  );
}
