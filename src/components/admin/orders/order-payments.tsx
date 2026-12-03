import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { formatInstant } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { PaymentView, RefundView } from "@/modules/orders/types";
import { MANUAL_METHOD_LABELS } from "@/components/admin/payments/schemas";
import { Money } from "@/components/data/money";
import { StatusBadge } from "@/components/data/status-badge";

const PROVIDER_LABELS: Record<PaymentView["provider"], string> = { PAYSTACK: "Paystack", MANUAL: "Recorded by staff", NONE: "No payment needed" };
const PURPOSE_LABELS: Record<PaymentView["purpose"], string> = { FULL: "Full payment", DEPOSIT: "Deposit", BALANCE: "Balance" };

function channelText(payment: PaymentView): string | null {
  if (payment.provider === "MANUAL") return payment.channel ? (MANUAL_METHOD_LABELS[payment.channel as keyof typeof MANUAL_METHOD_LABELS] ?? payment.channel) : null;
  const parts = [payment.channel ? payment.channel.replace(/_/g, " ") : null, payment.cardBrand && payment.cardLast4 ? `${payment.cardBrand} •••• ${payment.cardLast4}` : null, payment.bank].filter(Boolean);
  const text = parts.join(", ");
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : null;
}

/** Every payment attempt and refund on an order, newest first, each linking to its payment page. */
export function OrderPayments({ payments, refunds, linkToPayments }: { payments: PaymentView[]; refunds: RefundView[]; linkToPayments: boolean }) {
  if (payments.length === 0) return <p className="text-sm text-muted">No payment has been started on this order yet.</p>;
  const ordered = [...payments].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return (
    <ul className="grid min-w-0 gap-3">
      {ordered.map((payment) => {
        const paymentRefunds = refunds.filter((refund) => refund.paymentId === payment.id);
        const channel = channelText(payment);
        return (
          <li key={payment.id} className="min-w-0 rounded-control border border-line p-3.5">
            <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-3 gap-y-2">
              <div className="min-w-0">
                <p className="font-semibold text-espresso">
                  {PURPOSE_LABELS[payment.purpose]} <span className="font-normal text-muted">· {PROVIDER_LABELS[payment.provider]}</span>
                </p>
                <p className="text-xs break-anywhere text-muted">{payment.reference}</p>
              </div>
              <StatusBadge kind="payment" status={payment.status} size="sm" />
            </div>

            <dl className="mt-3 grid min-w-0 gap-1 text-sm">
              <div className="flex min-w-0 flex-wrap justify-between gap-x-4">
                <dt className="text-muted">{payment.status === "SUCCEEDED" || payment.amountReceived > 0 ? "Received" : "Amount"}</dt>
                <dd>
                  <Money amount={payment.amountReceived > 0 ? payment.amountReceived : payment.amount} className="font-medium text-espresso" />
                  {payment.amountReceived > 0 && payment.amountReceived !== payment.amount ? <span className="text-muted"> of {formatMoney(payment.amount)} asked</span> : null}
                </dd>
              </div>
              {payment.paidAt ? (
                <div className="flex min-w-0 flex-wrap justify-between gap-x-4">
                  <dt className="text-muted">Paid</dt>
                  <dd className="text-espresso">{formatInstant(payment.paidAt)}</dd>
                </div>
              ) : (
                <div className="flex min-w-0 flex-wrap justify-between gap-x-4">
                  <dt className="text-muted">Started</dt>
                  <dd className="text-espresso">{formatInstant(payment.createdAt)}</dd>
                </div>
              )}
              {channel ? (
                <div className="flex min-w-0 flex-wrap justify-between gap-x-4">
                  <dt className="text-muted">Method</dt>
                  <dd className="min-w-0 break-anywhere text-espresso">{channel}</dd>
                </div>
              ) : null}
              {payment.fees ? (
                <div className="flex min-w-0 flex-wrap justify-between gap-x-4">
                  <dt className="text-muted">Provider fee</dt>
                  <dd>
                    <Money amount={payment.fees} className="text-espresso" />
                  </dd>
                </div>
              ) : null}
              {payment.amountRefunded > 0 ? (
                <div className="flex min-w-0 flex-wrap justify-between gap-x-4">
                  <dt className="text-muted">Refunded</dt>
                  <dd>
                    <Money amount={payment.amountRefunded} className="text-espresso" />
                  </dd>
                </div>
              ) : null}
            </dl>

            {payment.reviewReason ? <p className="mt-2 rounded-control bg-warning-soft px-3 py-2 text-sm text-espresso">Held for review: {payment.reviewReason}</p> : null}
            {payment.refundDue > 0 ? <p className="mt-2 rounded-control bg-warning-soft px-3 py-2 text-sm text-espresso">{formatMoney(payment.refundDue)} should be given back to the customer.</p> : null}
            {payment.failureReason && payment.status !== "SUCCEEDED" ? <p className="mt-2 text-sm text-cocoa">Reason: {payment.failureReason}</p> : null}
            {payment.note ? <p className="mt-2 text-sm break-anywhere text-cocoa">Note: {payment.note}</p> : null}

            {paymentRefunds.length ? (
              <ul className="mt-3 grid min-w-0 gap-2 border-t border-line pt-3">
                {paymentRefunds.map((refund) => (
                  <li key={refund.id} className="min-w-0 text-sm">
                    <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <span className="text-espresso">
                        Refund of <Money amount={refund.amount} className="font-medium" />
                      </span>
                      <StatusBadge kind="refund" status={refund.status} size="sm" />
                    </div>
                    <p className="break-anywhere text-muted">
                      {refund.reason}
                      {refund.initiatedByName ? ` · by ${refund.initiatedByName}` : ""} · {formatInstant(refund.processedAt ?? refund.createdAt)}
                    </p>
                    {refund.failureReason ? <p className="text-danger">{refund.failureReason}</p> : null}
                  </li>
                ))}
              </ul>
            ) : null}

            {linkToPayments ? (
              <Link href={`/admin/payments/${payment.id}`} className="mt-2 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-espresso underline decoration-line-strong underline-offset-4 hover:decoration-espresso">
                Open payment
                <ArrowUpRight aria-hidden="true" className="size-4" />
              </Link>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
