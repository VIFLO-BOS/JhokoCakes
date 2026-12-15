import { cn } from "@/lib/utils";
import type { ScheduleRow } from "@/components/content/schedule";

/** Days and their times as a definition list: stacked below 320px, side by side from there up. */
export function ScheduleList({ rows, closedLabel = "Closed", className }: { rows: ScheduleRow[]; closedLabel?: string; className?: string }) {
  return (
    <dl className={cn("min-w-0 divide-y divide-line", className)}>
      {rows.map((row) => (
        <div key={row.label} className="grid min-w-0 gap-0.5 py-3 first:pt-0 last:pb-0 2xs:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] 2xs:gap-4">
          <dt className="font-medium text-espresso">{row.label}</dt>
          <dd className="min-w-0 text-cocoa">
            {row.times.length === 0 ? (
              <span className="text-muted">{closedLabel}</span>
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
