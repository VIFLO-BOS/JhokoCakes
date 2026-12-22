import type { Metadata } from "next";
import Link from "next/link";
import { addDays, dateKeyAt, formatDateKey } from "@/lib/dates";
import { can } from "@/server/auth/permissions";
import { requireStaff } from "@/server/auth/session";
import { logger } from "@/server/logger";
import { MAX_RANGE_DAYS, REVENUE_DEFINITIONS, bestsellers, hrefWith, orderCounts, readParam, resolveRange, revenueSummary, salesByDay, systemAlerts, type SearchParams } from "@/modules/analytics";
import { OVERVIEW_DEFINITIONS } from "@/modules/analytics/overview-definitions";
import { listLowStock } from "@/modules/catalog";
import { countInquiriesByStatus } from "@/modules/custom-orders";
import { countOpenQuotations } from "@/modules/custom-orders/quotations";
import { listOrdersForStaff } from "@/modules/orders";
import { countPendingReviews } from "@/modules/reviews";
import { Money } from "@/components/data/money";
import { PageHeader } from "@/components/data/page-header";
import { Alert } from "@/components/ui/alert";
import { Panel, PanelHeader } from "@/components/ui/card";
import { DefinitionButton } from "@/components/admin/overview/definition-button";
import { FigureTile } from "@/components/admin/overview/figure-tile";
import { RangePicker } from "@/components/admin/overview/range-picker";
import { SalesChart } from "@/components/admin/overview/sales-chart";
import { SystemAlerts } from "@/components/admin/overview/system-alerts";
import { UpcomingOrders } from "@/components/admin/overview/upcoming-orders";

// The dashboard layout's title template applies to pages below it, not to this one beside it.
export const metadata: Metadata = { title: { absolute: "Overview | Dashboard | Jhoko Cakes" } };

/**
 * The staff overview (ARCHITECTURE §6.5, §22.5; ROADMAP Phase 10). Every figure is read from the
 * database in Lagos time and shown only to roles allowed to see it: money needs `analytics:read`,
 * so the kitchen sees an operations view. Each block loads independently; one failing does not
 * hide the others.
 */

type Loaded<T> = { state: "ok"; value: T } | { state: "failed" } | { state: "hidden" };

const HIDDEN = { state: "hidden" } as const;

async function load<T>(allowed: boolean, read: () => Promise<T>): Promise<Loaded<T>> {
  if (!allowed) return HIDDEN;
  try {
    return { state: "ok", value: await read() };
  } catch (error) {
    logger.error("overview.section_failed", { error });
    return { state: "failed" };
  }
}

function SectionFailed({ what }: { what: string }) {
  return (
    <Alert tone="warning" title={`${what} could not be loaded right now`}>
      Reload the page to try again. The rest of the overview is unaffected.
    </Alert>
  );
}

function count(value: number): string {
  return value.toLocaleString("en-NG");
}

export default async function OverviewPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await requireStaff("dashboard:access", "/admin");
  const params = await searchParams;
  const today = dateKeyAt(new Date());
  const tomorrow = addDays(today, 1);
  const yesterday = addDays(today, -1);
  const range = resolveRange(params, today);
  const denied = readParam(params, "denied") === "1";

  const canOrders = can(user, "order:read");
  const canMoney = can(user, "analytics:read");
  const canStock = can(user, "inventory:read");
  const canCatalog = can(user, "catalog:read");
  const canInquiries = can(user, "inquiry:read");
  const canQuotes = can(user, "quotation:manage");
  const canReviews = can(user, "review:moderate");

  const [revenue, counts, sales, best, todayOrders, tomorrowOrders, overdue, lowStock, alerts, openQuotes, inquiries, pendingReviews] = await Promise.all([
    load(canMoney, () => revenueSummary(range)),
    load(canOrders, () => orderCounts(range)),
    load(canMoney && range.days > 1, () => salesByDay(range)),
    load(canMoney, () => bestsellers(range, 5)),
    load(canOrders, () => listOrdersForStaff({ status: "active", scheduledFrom: today, scheduledTo: today, sort: "scheduled-asc", pageSize: 8 })),
    load(canOrders, () => listOrdersForStaff({ status: "active", scheduledFrom: tomorrow, scheduledTo: tomorrow, sort: "scheduled-asc", pageSize: 8 })),
    load(canOrders, () => listOrdersForStaff({ status: "active", scheduledTo: yesterday, sort: "scheduled-asc", pageSize: 1 })),
    load(canStock, () => listLowStock(8)),
    load(true, () => systemAlerts()),
    load(canQuotes, () => countOpenQuotations()),
    load(canInquiries, () => countInquiriesByStatus()),
    load(canReviews, () => countPendingReviews()),
  ]);

  const visibleAlerts = alerts.state === "ok" ? alerts.value.filter((alert) => can(user, alert.permission)) : [];
  const queue = counts.state === "ok" ? counts.value.queue : null;

  return (
    <div className="grid min-w-0 gap-6 sm:gap-8">
      <PageHeader
        className="mb-0 sm:mb-0"
        title="Overview"
        description={
          <>
            {formatDateKey(today)}, Lagos time. {canMoney ? "Orders, money and anything that needs a person." : "Orders to prepare and anything that needs a person."}
          </>
        }
      />

      {denied ? (
        <Alert tone="warning" role="alert" title="You do not have access to that page">
          Your role does not include it. Ask the owner if you need it.
        </Alert>
      ) : null}

      {/* ── Needs attention ── */}
      <section aria-labelledby="alerts-heading" className="min-w-0">
        <h2 id="alerts-heading" className="text-title mb-3">
          Needs attention
        </h2>
        {alerts.state === "failed" ? <SectionFailed what="System checks" /> : <SystemAlerts alerts={visibleAlerts} canRetry={can(user, "order:manage")} />}
      </section>

      {/* ── Right now ── */}
      {canOrders || canInquiries || canQuotes || canReviews ? (
        <section aria-labelledby="now-heading" className="min-w-0">
          <h2 id="now-heading" className="text-title mb-3">
            Right now
          </h2>
          {counts.state === "failed" ? <SectionFailed what="Order counts" /> : null}
          <div className="grid min-w-0 gap-3 2xs:grid-cols-2 lg:grid-cols-4">
            {queue ? (
              <>
                <FigureTile label="To prepare" value={count(queue.toPrepare)} hint="Confirmed, not started" definition={OVERVIEW_DEFINITIONS.toPrepare} href="/admin/orders?status=CONFIRMED" tone={queue.toPrepare > 0 ? "info" : "neutral"} />
                <FigureTile label="In progress" value={count(queue.inProgress)} hint="Being prepared or on the way" definition={OVERVIEW_DEFINITIONS.inProgress} href="/admin/orders" />
                <FigureTile label="Awaiting payment" value={count(queue.awaitingPayment)} hint="Not yet confirmed" definition={OVERVIEW_DEFINITIONS.awaitingPayment} href="/admin/orders?status=PENDING_PAYMENT" />
              </>
            ) : null}
            {overdue.state === "ok" && overdue.value.total > 0 ? (
              <FigureTile label="Overdue" value={count(overdue.value.total)} hint="Scheduled before today, not completed" tone="danger" definition={OVERVIEW_DEFINITIONS.overdue} href={hrefWith("/admin/orders", { to: yesterday, sort: "scheduled-asc" })} />
            ) : null}
            {inquiries.state === "ok" ? (
              <FigureTile label="New custom requests" value={count(inquiries.value.new)} hint={inquiries.value.new > 0 ? "Waiting for a first reply" : "All answered"} tone={inquiries.value.new > 0 ? "warning" : "neutral"} href="/admin/custom-orders?status=new" />
            ) : null}
            {openQuotes.state === "ok" ? <FigureTile label="Open quotations" value={count(openQuotes.value)} hint="Sent and waiting for the customer" href="/admin/custom-orders?status=quoted" /> : null}
            {pendingReviews.state === "ok" ? (
              <FigureTile label="Reviews to approve" value={count(pendingReviews.value)} hint={pendingReviews.value > 0 ? "Not shown until approved" : "None waiting"} tone={pendingReviews.value > 0 ? "warning" : "neutral"} href="/admin/reviews?status=pending" />
            ) : null}
          </div>
          {inquiries.state === "failed" || openQuotes.state === "failed" || pendingReviews.state === "failed" || overdue.state === "failed" ? (
            <div className="mt-3">
              <SectionFailed what="Some of these counts" />
            </div>
          ) : null}
        </section>
      ) : null}

      {/* ── Today and tomorrow ── */}
      {canOrders ? (
        <Panel>
          <PanelHeader
            title={
              <span className="inline-flex items-center gap-2">
                Today and tomorrow
                <DefinitionButton figure="Today and tomorrow" definition={OVERVIEW_DEFINITIONS.upcoming} className="-my-3 -ml-1" />
              </span>
            }
            description="Confirmed orders due, soonest first."
          />
          {todayOrders.state === "ok" && tomorrowOrders.state === "ok" ? (
            <UpcomingOrders
              days={[
                { title: "Today", dateKey: today, rows: todayOrders.value.items, total: todayOrders.value.total, href: hrefWith("/admin/orders", { from: today, to: today, sort: "scheduled-asc" }) },
                { title: "Tomorrow", dateKey: tomorrow, rows: tomorrowOrders.value.items, total: tomorrowOrders.value.total, href: hrefWith("/admin/orders", { from: tomorrow, to: tomorrow, sort: "scheduled-asc" }) },
              ]}
            />
          ) : (
            <SectionFailed what="Upcoming orders" />
          )}
        </Panel>
      ) : null}

      {/* ── The chosen period ── */}
      {canOrders || canMoney ? (
        <section aria-labelledby="period-heading" className="grid min-w-0 gap-4">
          <div className="grid min-w-0 gap-3">
            <div className="min-w-0">
              <h2 id="period-heading" className="text-title">
                {canMoney ? "Sales and orders" : "Orders"}
              </h2>
              <p className="mt-1 text-sm text-muted">{range.label}</p>
            </div>
            <RangePicker preset={range.preset} fromKey={range.fromKey} toKey={range.toKey} today={today} maxDays={MAX_RANGE_DAYS} />
          </div>

          {revenue.state === "failed" ? <SectionFailed what="Revenue" /> : null}
          {counts.state === "failed" ? <SectionFailed what="Order figures" /> : null}

          <div className="grid min-w-0 gap-3 2xs:grid-cols-2 lg:grid-cols-3">
            {revenue.state === "ok" ? (
              <>
                <FigureTile
                  label="Net revenue"
                  value={<Money amount={revenue.value.net} />}
                  definition={REVENUE_DEFINITIONS.net}
                  hint={
                    <>
                      <Money amount={revenue.value.gross} /> received
                      {revenue.value.refunded > 0 ? (
                        <>
                          , <Money amount={revenue.value.refunded} /> refunded
                        </>
                      ) : null}
                      {revenue.value.fees > 0 ? (
                        <>
                          . Provider fees <Money amount={revenue.value.fees} /> (not deducted)
                        </>
                      ) : null}
                    </>
                  }
                />
                <FigureTile label="Average order value" value={<Money amount={revenue.value.averageOrderValue} />} definition={REVENUE_DEFINITIONS.averageOrderValue} hint={`Across ${count(revenue.value.paidOrders)} paid ${revenue.value.paidOrders === 1 ? "order" : "orders"}`} />
                <FigureTile label="Paid orders" value={count(revenue.value.paidOrders)} definition={OVERVIEW_DEFINITIONS.paidOrders} hint="Received a successful payment" />
              </>
            ) : null}
            {counts.state === "ok" ? (
              <>
                <FigureTile
                  label="Orders placed"
                  value={count(counts.value.placed.total)}
                  definition={OVERVIEW_DEFINITIONS.placed}
                  hint={
                    [
                      counts.value.placed.byStatus.PENDING_PAYMENT ? `${count(counts.value.placed.byStatus.PENDING_PAYMENT)} still awaiting payment` : null,
                      counts.value.placed.byStatus.EXPIRED ? `${count(counts.value.placed.byStatus.EXPIRED)} expired unpaid` : null,
                    ]
                      .filter(Boolean)
                      .join(", ") || "Any status"
                  }
                />
                <FigureTile label="Completed" value={count(counts.value.completed)} definition={OVERVIEW_DEFINITIONS.completed} hint="Delivered or collected" tone={counts.value.completed > 0 ? "success" : "neutral"} />
                <FigureTile label="Cancelled" value={count(counts.value.cancelled)} definition={OVERVIEW_DEFINITIONS.cancelled} hint="By staff or the customer" tone={counts.value.cancelled > 0 ? "danger" : "neutral"} />
              </>
            ) : null}
          </div>

          {canMoney ? (
            <Panel>
              <PanelHeader
                title={
                  <span className="inline-flex items-center gap-2">
                    Money received
                    <DefinitionButton figure="Money received" definition={OVERVIEW_DEFINITIONS.sales} className="-my-3 -ml-1" />
                  </span>
                }
                description={range.label}
              />
              {range.days <= 1 ? (
                <p className="text-sm text-cocoa">
                  {revenue.state === "ok" ? (
                    <>
                      <Money amount={revenue.value.gross} className="font-semibold text-espresso" /> received {range.preset === "today" ? "today" : "on this day"} from {count(revenue.value.paidOrders)} {revenue.value.paidOrders === 1 ? "order" : "orders"}.{" "}
                    </>
                  ) : null}
                  Choose a longer period to see money received day by day.
                </p>
              ) : sales.state === "ok" ? (
                sales.value.some((day) => day.gross > 0) ? (
                  <SalesChart days={sales.value} periodLabel={range.label} />
                ) : (
                  <p className="rounded-control border border-dashed border-line-strong px-3.5 py-6 text-center text-sm text-muted">No payments were received in this period.</p>
                )
              ) : (
                <SectionFailed what="The sales chart" />
              )}
            </Panel>
          ) : null}
        </section>
      ) : null}

      {/* ── Bestsellers and stock ── */}
      {canMoney || canStock ? (
        <div className="grid min-w-0 gap-6 lg:grid-cols-2">
          {canMoney ? (
            <Panel>
              <PanelHeader
                title={
                  <span className="inline-flex items-center gap-2">
                    Best sellers
                    <DefinitionButton figure="Best sellers" definition={OVERVIEW_DEFINITIONS.bestsellers} className="-my-3 -ml-1" />
                  </span>
                }
                description={range.label}
              />
              {best.state === "ok" ? (
                best.value.length === 0 ? (
                  <p className="rounded-control border border-dashed border-line-strong px-3.5 py-6 text-center text-sm text-muted">Nothing was sold in this period.</p>
                ) : (
                  <ol className="divide-y divide-line">
                    {best.value.map((item, index) => (
                      <li key={`${item.productRef ?? item.name}-${index}`} className="flex min-w-0 items-start gap-3 py-3 first:pt-0 last:pb-0">
                        <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-blush text-xs font-semibold text-espresso">
                          {index + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          {item.productRef && canCatalog ? (
                            <Link href={`/admin/products/${item.productRef}`} className="font-medium break-anywhere text-espresso underline decoration-line-strong underline-offset-4 hover:decoration-espresso">
                              {item.name}
                            </Link>
                          ) : (
                            <p className="font-medium break-anywhere text-espresso">{item.name}</p>
                          )}
                          <p className="text-sm text-muted">
                            {count(item.quantity)} sold · <Money amount={item.revenue} className="text-cocoa" />
                          </p>
                        </div>
                      </li>
                    ))}
                  </ol>
                )
              ) : (
                <SectionFailed what="Best sellers" />
              )}
            </Panel>
          ) : null}

          {canStock ? (
            <Panel>
              <PanelHeader
                title={
                  <span className="inline-flex items-center gap-2">
                    Low stock
                    <DefinitionButton figure="Low stock" definition={OVERVIEW_DEFINITIONS.lowStock} className="-my-3 -ml-1" />
                  </span>
                }
                description="Sizes at or below their alert level."
                action={
                  canCatalog ? (
                    <Link href="/admin/inventory?stock=low" className="inline-flex min-h-11 items-center text-sm font-medium text-cocoa underline decoration-line-strong underline-offset-4 hover:text-espresso">
                      See all
                    </Link>
                  ) : null
                }
              />
              {lowStock.state === "ok" ? (
                lowStock.value.length === 0 ? (
                  <p className="rounded-control border border-dashed border-line-strong px-3.5 py-6 text-center text-sm text-muted">Everything counted in stock is above its alert level.</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {lowStock.value.map((row) => (
                      <li key={`${row.productId}-${row.variantId}`} className="flex min-w-0 flex-wrap items-start justify-between gap-x-3 gap-y-1 py-3 first:pt-0 last:pb-0">
                        <div className="min-w-0">
                          {canCatalog ? (
                            <Link href={`/admin/products/${row.productId}`} className="font-medium break-anywhere text-espresso underline decoration-line-strong underline-offset-4 hover:decoration-espresso">
                              {row.productName}
                            </Link>
                          ) : (
                            <p className="font-medium break-anywhere text-espresso">{row.productName}</p>
                          )}
                          <p className="text-sm break-anywhere text-muted">{row.variantLabel}</p>
                        </div>
                        <p className={row.stock === 0 ? "text-sm font-semibold text-danger" : "text-sm font-medium text-warning"}>{row.stock === 0 ? "Sold out" : `${count(row.stock)} left (alert at ${count(row.threshold)})`}</p>
                      </li>
                    ))}
                  </ul>
                )
              ) : (
                <SectionFailed what="Stock levels" />
              )}
            </Panel>
          ) : null}
        </div>
      ) : null}

      {canMoney ? null : <p className="text-sm text-muted">Sales and revenue figures are shown to managers and the owner.</p>}
    </div>
  );
}
