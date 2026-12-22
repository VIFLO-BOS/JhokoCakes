import { formatDateKey } from "@/lib/dates";
import { formatMoney, NAIRA } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { DaySales } from "@/modules/analytics";

/**
 * Money received over a period as columns (ARCHITECTURE §16: design tokens only, no chart package).
 * Up to 45 days shows one column per day; longer periods group into weeks, then months, so columns
 * stay readable on a phone. The plot is a picture for sighted readers; the same figures are in the
 * table under it.
 */

type Unit = "day" | "week" | "month";
type Bucket = { key: string; label: string; short: string; gross: number; orders: number };

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] as const;

function shortDay(dateKey: string): string {
  return formatDateKey(dateKey, "medium").replace(/ \d{4}$/, "");
}

function bucketise(days: readonly DaySales[]): { unit: Unit; buckets: Bucket[] } {
  if (days.length <= 45) {
    return { unit: "day", buckets: days.map((day) => ({ key: day.date, label: formatDateKey(day.date), short: shortDay(day.date), gross: day.gross, orders: day.orders })) };
  }
  if (days.length <= 190) {
    const buckets: Bucket[] = [];
    for (let index = 0; index < days.length; index += 7) {
      const chunk = days.slice(index, index + 7);
      const first = chunk[0]!;
      const last = chunk[chunk.length - 1]!;
      buckets.push({
        key: first.date,
        label: `${formatDateKey(first.date, "medium")} to ${formatDateKey(last.date, "medium")}`,
        short: shortDay(first.date),
        gross: chunk.reduce((total, day) => total + day.gross, 0),
        orders: chunk.reduce((total, day) => total + day.orders, 0),
      });
    }
    return { unit: "week", buckets };
  }
  const byMonth = new Map<string, Bucket>();
  for (const day of days) {
    const key = day.date.slice(0, 7);
    const month = MONTHS[Number(key.slice(5, 7)) - 1] ?? "";
    const bucket = byMonth.get(key) ?? { key, label: `${month} ${key.slice(0, 4)}`, short: `${month.slice(0, 3)} ${key.slice(2, 4)}`, gross: 0, orders: 0 };
    bucket.gross += day.gross;
    bucket.orders += day.orders;
    byMonth.set(key, bucket);
  }
  return { unit: "month", buckets: [...byMonth.values()] };
}

/** The smallest "round" amount (1, 2, 2.5 or 5 × a power of ten) at or above `value`. */
function niceCeil(value: number): number {
  if (value <= 0) return 0;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  for (const step of [1, 2, 2.5, 5, 10]) {
    if (step * magnitude >= value) return Math.ceil(step * magnitude);
  }
  return Math.ceil(10 * magnitude);
}

/** "₦150K", "₦1.2M" for axis ticks. Integer arithmetic on kobo; full amounts are in the table. */
function compactNaira(kobo: number): string {
  const tenths = (unit: number) => {
    const count = Math.round(kobo / unit);
    return `${Math.floor(count / 10)}${count % 10 ? `.${count % 10}` : ""}`;
  };
  if (kobo >= 100_000_000) return `${NAIRA}${tenths(10_000_000)}M`;
  if (kobo >= 100_000) return `${NAIRA}${tenths(10_000)}K`;
  return `${NAIRA}${Math.round(kobo / 100)}`;
}

const UNIT_WORDS: Record<Unit, { column: string; per: string }> = {
  day: { column: "Day", per: "per day" },
  week: { column: "Week starting", per: "per week" },
  month: { column: "Month", per: "per month" },
};

export function SalesChart({ days, periodLabel }: { days: readonly DaySales[]; periodLabel: string }) {
  const { unit, buckets } = bucketise(days);
  const total = buckets.reduce((sum, bucket) => sum + bucket.gross, 0);
  const peak = buckets.reduce<Bucket | null>((best, bucket) => (!best || bucket.gross > best.gross ? bucket : best), null);
  const top = niceCeil(peak?.gross ?? 0);
  const ticks = top > 0 ? [top, Math.round(top / 2), 0] : [0];
  const count = buckets.length;
  const middle = Math.floor((count - 1) / 2);
  /** First and last dates always; the middle one once the chart is 24rem wide; every one (up to 7) from 42rem. */
  const labelVisibility = (index: number): string | null => {
    if (index === 0 || index === count - 1) return "";
    if (index === middle) return "hidden @sm:inline";
    return count <= 7 ? "hidden @2xl:inline" : null;
  };
  const summary = `Money received ${UNIT_WORDS[unit].per}, ${periodLabel}: ${formatMoney(total)} in total${peak && peak.gross > 0 ? `; highest ${formatMoney(peak.gross)} (${peak.label})` : ""}.`;

  return (
    <figure className="@container min-w-0">
      <div className="flex min-w-0 gap-2">
        {/* Value axis */}
        <div aria-hidden="true" className="w-11 shrink-0 text-right text-xs text-muted tabular-nums">
          <div className="relative h-48">
            {ticks.map((tick) => (
              <span key={tick} className="absolute right-0 translate-y-1/2 leading-none" style={{ bottom: top > 0 ? `${(tick / top) * 100}%` : "0%" }}>
                {compactNaira(tick)}
              </span>
            ))}
          </div>
        </div>

        {/* Plot, scrolling inside itself when the columns would be thinner than 6px */}
        <div className="min-w-0 flex-1 overflow-x-auto">
          <div className="relative min-w-full" style={{ minWidth: `${count * 6}px` }}>
            <div role="img" aria-label={summary} className="relative h-48 border-b border-line-strong">
              {ticks
                .filter((tick) => tick > 0)
                .map((tick) => (
                  <span key={tick} aria-hidden="true" className="absolute inset-x-0 h-px bg-line" style={{ bottom: `${(tick / top) * 100}%` }} />
                ))}
              <div aria-hidden="true" className="absolute inset-0 flex items-end gap-[2px]">
                {buckets.map((bucket, index) => {
                  const height = top > 0 ? (bucket.gross / top) * 100 : 0;
                  const align = index < count / 3 ? "left-0" : index >= (count * 2) / 3 ? "right-0" : "left-1/2 -translate-x-1/2";
                  return (
                    <div key={bucket.key} className="group relative flex h-full min-w-0 flex-1 items-end justify-center">
                      {bucket.gross > 0 ? <div className="w-full max-w-6 rounded-t-[4px] bg-cocoa transition-colors duration-150 ease-brand group-hover:bg-deep" style={{ height: `max(${height}%, 2px)` }} /> : null}
                      <div className={cn("pointer-events-none absolute top-0 z-10 hidden w-max max-w-44 rounded-control border border-line bg-white px-2.5 py-1.5 text-xs shadow-overlay group-hover:block", align)}>
                        <p className="font-semibold text-espresso">{bucket.label}</p>
                        <p className="price-figures text-espresso">{formatMoney(bucket.gross)}</p>
                        {unit === "day" ? <p className="text-muted">{bucket.orders === 1 ? "1 order paid" : `${bucket.orders} orders paid`}</p> : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            {/* Date axis: as many dates as fit without colliding */}
            <div aria-hidden="true" className="relative h-6 text-xs text-muted">
              {buckets.map((bucket, index) =>
                labelVisibility(index) !== null ? (
                  <span
                    key={bucket.key}
                    className={cn("absolute top-1.5 whitespace-nowrap", index === 0 ? "left-0" : index === count - 1 ? "right-0" : "-translate-x-1/2", labelVisibility(index))}
                    style={index === 0 || index === count - 1 ? undefined : { left: `${((index + 0.5) / count) * 100}%` }}
                  >
                    {bucket.short}
                  </span>
                ) : null,
              )}
            </div>
          </div>
        </div>
      </div>

      <figcaption className="mt-2 text-sm text-cocoa">{summary}</figcaption>

      <details className="group mt-3 min-w-0">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-medium text-espresso underline decoration-line-strong underline-offset-4 hover:decoration-espresso">Show the figures as a table</summary>
        <div className="mt-2 max-h-96 overflow-auto rounded-panel border border-line">
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">Money received {UNIT_WORDS[unit].per}, {periodLabel}</caption>
            <thead className="sticky top-0 bg-white">
              <tr className="border-b border-line">
                <th scope="col" className="text-eyebrow px-3 py-2 text-left text-muted">
                  {UNIT_WORDS[unit].column}
                </th>
                {unit === "day" ? (
                  <th scope="col" className="text-eyebrow px-3 py-2 text-right text-muted">
                    Orders
                  </th>
                ) : null}
                <th scope="col" className="text-eyebrow px-3 py-2 text-right text-muted">
                  Received
                </th>
              </tr>
            </thead>
            <tbody>
              {buckets.map((bucket) => (
                <tr key={bucket.key} className="border-b border-line last:border-b-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-espresso">
                    {unit === "day" ? formatDateKey(bucket.key, "short") : bucket.label}
                  </th>
                  {unit === "day" ? <td className="px-3 py-2 text-right tabular-nums text-cocoa">{bucket.orders}</td> : null}
                  <td className="price-figures px-3 py-2 text-right whitespace-nowrap text-espresso">{formatMoney(bucket.gross)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
