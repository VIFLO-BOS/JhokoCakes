import { formatInstant } from "@/lib/dates";
import type { PaymentEventRow } from "@/modules/payments/queries";
import type { RefundView } from "@/modules/orders/types";
import { Money } from "@/components/data/money";
import { StatusBadge } from "@/components/data/status-badge";

const SOURCE_LABELS: Record<string, string> = { WEBHOOK: "Message from Paystack", VERIFY: "Checked with Paystack", RECONCILE: "Reconciliation", MANUAL: "Staff" };

const EVENT_LABELS: Record<string, string> = {
  "charge.success": "Paystack reported a successful charge",
  "charge.failed": "Paystack reported a failed charge",
  "verify.success": "Verified as successful",
  "verify.failed": "Verified as failed",
  "verify.abandoned": "Verified as not completed",
  "verify.pending": "Still processing at Paystack",
  "verify.reversed": "Verified as reversed",
  "refund.processed": "Paystack completed a refund",
  "refund.pending": "Paystack is processing a refund",
  "refund.failed": "Paystack could not complete a refund",
};

function eventLabel(type: string): string {
  const known = EVENT_LABELS[type];
  if (known) return known;
  const text = type.replace(/[._]/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Every message received or check made about a payment, newest first. */
export function PaymentEvents({ events }: { events: PaymentEventRow[] }) {
  if (events.length === 0) return <p className="text-sm text-muted">No messages from the provider yet. Payments recorded by staff have none.</p>;
  return (
    <ol className="grid min-w-0 gap-0">
      {events.map((event) => (
        <li key={event.id} className="relative min-w-0 border-l-2 border-line pb-5 pl-4 last:pb-0">
          <span aria-hidden="true" className={`absolute top-1.5 -left-[5px] size-2 rounded-full ${event.error || !event.signatureValid ? "bg-danger" : "bg-champagne"}`} />
          <p className="font-medium break-anywhere text-espresso">{eventLabel(event.eventType)}</p>
          <p className="text-sm text-muted">
            {SOURCE_LABELS[event.source] ?? event.source} · <time dateTime={event.receivedAt.toISOString()}>{formatInstant(event.receivedAt)}</time>
          </p>
          {event.summary ? <p className="mt-0.5 text-sm break-anywhere text-cocoa">{event.summary}</p> : null}
          {!event.signatureValid ? <p className="mt-0.5 text-sm text-danger">The signature did not match, so this message was ignored.</p> : null}
          {event.error ? <p className="mt-0.5 text-sm break-anywhere text-danger">Could not be applied: {event.error}</p> : null}
          {!event.error && event.signatureValid && !event.processedAt ? <p className="mt-0.5 text-sm text-muted">Received; not processed yet.</p> : null}
          <p className="mt-0.5 font-mono text-xs break-anywhere text-muted">{event.eventType}</p>
        </li>
      ))}
    </ol>
  );
}

/** Refunds on one payment, newest first, with who started them and what happened. */
export function PaymentRefunds({ refunds }: { refunds: RefundView[] }) {
  if (refunds.length === 0) return <p className="text-sm text-muted">No refunds on this payment.</p>;
  return (
    <ul className="grid min-w-0 gap-3">
      {refunds.map((refund) => (
        <li key={refund.id} className="min-w-0 rounded-control border border-line p-3.5 text-sm">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <span className="text-espresso">
              Refund of <Money amount={refund.amount} className="font-semibold" />
            </span>
            <StatusBadge kind="refund" status={refund.status} size="sm" />
          </div>
          <p className="mt-1 break-anywhere text-cocoa">{refund.reason}</p>
          <p className="mt-1 text-muted">
            Started {formatInstant(refund.createdAt)}
            {refund.initiatedByName ? ` by ${refund.initiatedByName}` : ""}
            {refund.processedAt ? ` · ${refund.status === "FAILED" ? "failed" : "completed"} ${formatInstant(refund.processedAt)}` : ""}
          </p>
          {refund.status === "REQUESTED" ? <p className="mt-1 text-muted">Waiting to be sent to Paystack.</p> : null}
          {refund.status === "PENDING" ? <p className="mt-1 text-muted">Paystack accepted it and is sending the money back. This can take a few working days.</p> : null}
          {refund.failureReason ? <p className="mt-1 break-anywhere text-danger">{refund.failureReason}</p> : null}
          {refund.restocked ? <p className="mt-1 text-muted">Stock was returned to the shelf.</p> : null}
        </li>
      ))}
    </ul>
  );
}
