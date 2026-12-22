import { cn } from "@/lib/utils";
import type { ScheduleRow } from "@/components/content/schedule";

/** Days and their times as hairline rows: stacked below 320px, side by side from there up. */
export function ScheduleList({ rows, closedLabel = "Closed", className }: { rows: ScheduleRow[]; closedLabel?: string; className?: string }) {
  return (
    <dl className={cn("min-w-0 divide-y divide-hair-10", className)}>
      {rows.map((row) => (
        <div key={row.label} className="grid min-w-0 gap-0.5 py-3.5 first:pt-0 last:pb-0 2xs:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] 2xs:gap-4">
          <dt className="font-medium text-fg">{row.label}</dt>
          <dd className="min-w-0 text-fg-80 2xs:text-right">
            {row.times.length === 0 ? (
              <span className="text-fg-60">{closedLabel}</span>
            ) : row.times.length === 1 ? (
              row.times[0]
            ) : (
              <ul className="flex flex-col gap-0.5">
                {row.times.map((time) => (
                  <li key={time}>{time}</li>
                ))}
              </ul>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
