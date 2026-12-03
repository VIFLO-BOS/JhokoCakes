import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { formatInstant } from "@/lib/dates";
import { cn, humanise } from "@/lib/utils";
import type { AlertSeverity, SystemAlert } from "@/modules/analytics";
import { RetryTaskButton } from "@/components/admin/overview/retry-task-button";

const SEVERITY: Record<AlertSeverity, { box: string; icon: string; glyph: ReactNode; word: string }> = {
  danger: { box: "border-danger/25 bg-danger-soft", icon: "text-danger", glyph: <CircleAlert aria-hidden="true" className="size-5" />, word: "Urgent" },
  warning: { box: "border-warning/25 bg-warning-soft", icon: "text-warning", glyph: <TriangleAlert aria-hidden="true" className="size-5" />, word: "Needs attention" },
  info: { box: "border-info/25 bg-info-soft", icon: "text-info", glyph: <Info aria-hidden="true" className="size-5" />, word: "For information" },
};

/** Problems that need a person (ARCHITECTURE §22.5), most serious first. The page passes only the alerts the viewer can act on. */
export function SystemAlerts({ alerts, canRetry }: { alerts: SystemAlert[]; canRetry: boolean }) {
  if (alerts.length === 0) {
    return (
      <p className="flex items-center gap-2.5 rounded-control border border-success/25 bg-success-soft px-3.5 py-3 text-sm text-espresso">
        <CircleCheck aria-hidden="true" className="size-5 shrink-0 text-success" />
        Nothing needs attention. Payments, background tasks and settings all look healthy.
      </p>
    );
  }
  return (
    <ul className="grid min-w-0 gap-3">
      {alerts.map((alert) => {
        const style = SEVERITY[alert.severity];
        return (
          <li key={alert.id} className={cn("flex min-w-0 gap-3 rounded-control border p-3.5 text-sm text-espresso", style.box)}>
            <span className={cn("mt-px shrink-0", style.icon)}>{style.glyph}</span>
            <div className="min-w-0 flex-1 break-anywhere">
              <p>
                <span className="sr-only">{style.word}: </span>
                {alert.message}
              </p>
              {alert.href && alert.linkLabel ? (
                <Link href={alert.href} className="mt-1 inline-flex min-h-11 items-center font-semibold text-espresso underline decoration-line-strong underline-offset-4 hover:decoration-espresso">
                  {alert.linkLabel}
                </Link>
              ) : null}
              {alert.failedEvents?.length ? (
                <ul className="mt-3 grid min-w-0 gap-2">
                  {alert.failedEvents.map((event) => (
                    <li key={event.id} className="flex min-w-0 flex-col gap-2 rounded-control border border-line bg-white p-3 xs:flex-row xs:items-center xs:justify-between">
                      <div className="min-w-0">
                        <p className="font-medium">{humanise(event.type.replace(/\./g, " "))}</p>
                        <p className="text-xs text-muted">Created {formatInstant(event.createdAt)}</p>
                        {event.lastError ? <p className="mt-1 line-clamp-3 text-xs text-cocoa">{event.lastError}</p> : null}
                      </div>
                      {canRetry ? <RetryTaskButton eventId={event.id} label={humanise(event.type.replace(/\./g, " "))} /> : null}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
