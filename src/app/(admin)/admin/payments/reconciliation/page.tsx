import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, CircleCheck, History } from "lucide-react";
import { dateKeyAt, formatDateKey, formatInstant, formatRelative } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { pluralise } from "@/lib/utils";
import { can } from "@/server/auth/permissions";
import { requireStaff } from "@/server/auth/session";
import { paymentsConfigured } from "@/modules/payments";
import { listOpenReconciliationItems, listReconciliationRuns, type ReconciliationItemRow, type ReconciliationRunRow } from "@/modules/payments/queries";
import { EmptyState } from "@/components/data/empty-state";
import { Money } from "@/components/data/money";
import { PageHeader } from "@/components/data/page-header";
import { ResponsiveTable, type TableColumn } from "@/components/data/responsive-table";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Panel, PanelHeader } from "@/components/ui/card";
import { RECONCILIATION_ISSUES } from "@/components/admin/payments/labels";
import { ReconciliationRunForm } from "@/components/admin/payments/reconciliation-run-form";
import { ResolveItemForm } from "@/components/admin/payments/resolve-item-form";

export const metadata: Metadata = { title: "Reconciliation" };

const linkClasses = "inline-flex min-h-11 items-center gap-1 text-sm font-medium text-espresso underline decoration-line-strong underline-offset-4 hover:decoration-espresso";

/** "3 Dec 2026" or "1 Dec 2026 to 3 Dec 2026" for a run's [start, end) period. */
function periodLabel(start: Date, end: Date): string {
  const first = dateKeyAt(start);
  const last = dateKeyAt(new Date(end.getTime() - 1));
  return first === last ? formatDateKey(first, "medium") : `${formatDateKey(first, "medium")} to ${formatDateKey(last, "medium")}`;
}

/** The stored details of a difference, as label / value pairs a person can read. */
function itemFacts(details: Record<string, unknown>): { label: string; value: string }[] {
  const facts: { label: string; value: string }[] = [];
  const money = (key: string, label: string) => {
    const value = details[key];
    if (typeof value === "number" && Number.isInteger(value)) facts.push({ label, value: formatMoney(value) });
  };
  money("providerAmount", "Paystack amount");
  money("ourAmount", "Our amount");
  const providerStatus = details.providerStatus;
  if (typeof providerStatus === "string") facts.push({ label: "Paystack status", value: providerStatus });
  const ourStatus = details.ourStatus;
  if (typeof ourStatus === "string") facts.push({ label: "Our status", value: ourStatus.replace(/_/g, " ").toLowerCase() });
  const paidAt = details.paidAt;
  if (typeof paidAt === "string" && !Number.isNaN(Date.parse(paidAt))) facts.push({ label: "Paid at Paystack", value: formatInstant(paidAt) });
  return facts;
}

function RunsTable({ runs }: { runs: ReconciliationRunRow[] }) {
  const columns: TableColumn<ReconciliationRunRow>[] = [
    {
      key: "period",
      header: "Period",
      primary: true,
      cell: (run) => (
        <span className="flex min-w-0 flex-col">
          <span className="font-semibold">{periodLabel(run.periodStart, run.periodEnd)}</span>
          <span className="text-xs font-normal text-muted">Run {formatInstant(run.startedAt)}</span>
        </span>
      ),
    },
    {
      key: "result",
      header: "Result",
      cell: (run) =>
        run.finishedAt === null ? (
          <Badge tone="info" size="sm">
            Running
          </Badge>
        ) : run.ok ? (
          <Badge tone="success" size="sm">
            Finished
          </Badge>
        ) : (
          <span className="flex min-w-0 flex-col gap-1 md:items-start">
            <Badge tone="danger" size="sm" className="ml-auto md:ml-0">
              Failed
            </Badge>
            {run.error ? <span className="text-xs break-anywhere text-danger">{run.error}</span> : null}
          </span>
        ),
    },
    {
      key: "compared",
      header: "Compared",
      cell: (run) =>
        run.summary && typeof run.summary.providerCount === "number" ? (
          <span className="text-cocoa">
            {run.summary.providerCount} at Paystack, {run.summary.localCount ?? 0} ours, {run.summary.matched ?? 0} matched
          </span>
        ) : (
          <span className="text-muted">Nothing compared</span>
        ),
    },
    {
      key: "received",
      header: "Received",
      align: "right",
      cell: (run) =>
        run.summary && typeof run.summary.grossReceived === "number" ? (
          <span className="flex min-w-0 flex-col items-end">
            <Money amount={run.summary.grossReceived} className="text-espresso" />
            {typeof run.summary.fees === "number" && run.summary.fees > 0 ? <span className="text-xs whitespace-nowrap text-muted">{formatMoney(run.summary.fees)} fees</span> : null}
          </span>
        ) : (
          <span className="text-muted">None</span>
        ),
    },
    {
      key: "differences",
      header: "Differences",
      align: "right",
      cell: (run) =>
        run.openItems + run.resolvedItems === 0 ? (
          <span className="text-muted">None</span>
        ) : (
          <span className="whitespace-nowrap text-espresso">
            {run.openItems > 0 ? <span className="font-semibold text-warning">{run.openItems} open</span> : null}
            {run.openItems > 0 && run.resolvedItems > 0 ? ", " : null}
            {run.resolvedItems > 0 ? `${run.resolvedItems} resolved` : null}
          </span>
        ),
    },
  ];

  return (
    <ResponsiveTable
      rows={runs}
      columns={columns}
      rowKey={(run) => run.id}
      caption="Past reconciliation runs"
      empty={<EmptyState icon={<History />} title="No runs yet" description="Run a reconciliation above. The scheduled job also runs one for the previous day." />}
    />
  );
}

function OpenItem({ item, canResolve }: { item: ReconciliationItemRow; canResolve: boolean }) {
  const issue = RECONCILIATION_ISSUES[item.issue];
  const facts = itemFacts(item.details);
  return (
    <li className="min-w-0 rounded-panel border border-line bg-white p-4">
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="min-w-0">
          <p className="font-semibold break-anywhere text-espresso">{item.reference}</p>
          <p className="text-sm text-muted">
            Found {formatInstant(item.createdAt)} ({formatRelative(item.createdAt)}) · period starting {formatDateKey(dateKeyAt(item.periodStart), "medium")}
          </p>
        </div>
        <Badge tone="warning" size="sm">
          {issue.label}
        </Badge>
      </div>
      <p className="mt-2 text-sm text-cocoa">{issue.meaning}</p>
      {facts.length ? (
        <dl className="mt-3 grid min-w-0 gap-1 text-sm">
          {facts.map((fact) => (
            <div key={fact.label} className="flex min-w-0 flex-wrap justify-between gap-x-4">
              <dt className="text-muted">{fact.label}</dt>
              <dd className="min-w-0 break-anywhere text-espresso">{fact.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {item.payment ? (
        <div className="mt-2 flex min-w-0 flex-wrap gap-x-5">
          <Link href={`/admin/payments/${item.payment.id}`} className={linkClasses}>
            Open payment
            <ArrowUpRight aria-hidden="true" className="size-4" />
          </Link>
          <Link href={`/admin/orders/${item.payment.orderId}`} className={linkClasses}>
            Order {item.payment.orderNumber}
            <ArrowUpRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
      ) : (
        <p className="mt-2 text-sm text-muted">No payment of ours has this reference. Look it up in the Paystack dashboard.</p>
      )}
      {canResolve ? (
        <div className="mt-4 border-t border-line pt-4">
          <ResolveItemForm itemId={item.id} reference={item.reference} />
        </div>
      ) : null}
    </li>
  );
}

export default async function ReconciliationPage() {
  const user = await requireStaff("payment:read", "/admin/payments/reconciliation");
  const canResolve = can(user, "reconciliation:resolve");
  const [runs, items] = await Promise.all([listReconciliationRuns(20), listOpenReconciliationItems(100)]);
  const configured = paymentsConfigured();
  const today = dateKeyAt(new Date());
  const latest = runs[0];

  return (
    <div className="min-w-0">
      <PageHeader
        title="Reconciliation"
        description="Compares Paystack's successful transactions with our payments, by reference, amount and status. Each difference becomes an item to resolve."
        backHref="/admin/payments"
        backLabel="All payments"
      />

      <div className="grid min-w-0 gap-6">
        {!configured ? (
          <Alert tone="warning" title="Online payments are not set up">
            Without a Paystack key there is nothing to compare, so runs finish as failed. Set up payments first.
          </Alert>
        ) : null}

        <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <Panel>
            <PanelHeader title="Run a reconciliation" description="Lagos days, first and last included. Payments that Paystack shows as paid but we do not are verified and credited first." />
            {canResolve ? <ReconciliationRunForm today={today} /> : <p className="text-sm text-muted">A manager or admin can run a reconciliation.</p>}
          </Panel>

          <Panel>
            <PanelHeader title="Latest run" />
            {latest ? (
              <div className="grid min-w-0 gap-2 text-sm">
                <p className="font-semibold text-espresso">{periodLabel(latest.periodStart, latest.periodEnd)}</p>
                <p className="text-muted">
                  Run {formatInstant(latest.startedAt)} ({formatRelative(latest.startedAt)})
                </p>
                {latest.finishedAt === null ? (
                  <p className="text-cocoa">Still running.</p>
                ) : latest.ok ? (
                  <p className="text-cocoa">
                    {latest.summary?.providerCount ?? 0} successful at Paystack, {latest.summary?.localCount ?? 0} successful in our records, {latest.summary?.matched ?? 0} matched.{" "}
                    {pluralise(latest.summary?.newIssues ?? 0, "new difference")}.
                  </p>
                ) : (
                  <p className="break-anywhere text-danger">The run failed{latest.error ? `: ${latest.error}` : "."}</p>
                )}
                {latest.ok && latest.summary ? (
                  <dl className="mt-1 grid min-w-0 gap-1">
                    <div className="flex min-w-0 flex-wrap justify-between gap-x-4">
                      <dt className="text-muted">Received at Paystack</dt>
                      <dd>
                        <Money amount={latest.summary.grossReceived ?? 0} className="text-espresso" />
                      </dd>
                    </div>
                    <div className="flex min-w-0 flex-wrap justify-between gap-x-4">
                      <dt className="text-muted">Paystack fees</dt>
                      <dd>
                        <Money amount={latest.summary.fees ?? 0} className="text-espresso" />
                      </dd>
                    </div>
                    <div className="flex min-w-0 flex-wrap justify-between gap-x-4">
                      <dt className="text-muted">Refunded on those payments</dt>
                      <dd>
                        <Money amount={latest.summary.refunded ?? 0} className="text-espresso" />
                      </dd>
                    </div>
                  </dl>
                ) : null}
              </div>
            ) : (
              <p className="text-sm text-muted">No reconciliation has run yet.</p>
            )}
          </Panel>
        </div>

        <section aria-labelledby="open-items" className="grid min-w-0 gap-3">
          <div className="min-w-0">
            <h2 id="open-items" className="text-title">
              Open differences
              {items.length ? (
                <Badge tone="warning" size="sm" className="ml-2 align-middle">
                  {items.length}
                </Badge>
              ) : null}
            </h2>
            <p className="mt-0.5 text-sm text-muted">Each stays here until someone notes how it was settled; the note is kept in the audit log.</p>
          </div>
          {items.length ? (
            <ul className="grid min-w-0 gap-3 xl:grid-cols-2">
              {items.map((item) => (
                <OpenItem key={item.id} item={item} canResolve={canResolve} />
              ))}
            </ul>
          ) : (
            <EmptyState icon={<CircleCheck />} title="No open differences" description="Every difference found so far has been resolved." />
          )}
        </section>

        <section aria-labelledby="past-runs" className="grid min-w-0 gap-3">
          <div className="min-w-0">
            <h2 id="past-runs" className="text-title">
              Past runs
            </h2>
            <p className="mt-0.5 text-sm text-muted">The 20 most recent, newest first.</p>
          </div>
          <RunsTable runs={runs} />
        </section>
      </div>
    </div>
  );
}
