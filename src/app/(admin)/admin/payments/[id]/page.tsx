import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, type ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { formatInstant, formatRelative } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { can } from "@/server/auth/permissions";
import { getCurrentUserFresh, requireStaff } from "@/server/auth/session";
import { paymentsConfigured } from "@/modules/payments";
import { getPaymentForStaff } from "@/modules/payments/queries";
import { getPaymentOrderContext } from "@/modules/payments/staff-queries";
import { CopyButton } from "@/components/data/copy-button";
import { DefinitionList, type DefinitionItem } from "@/components/data/definition-list";
import { Money } from "@/components/data/money";
import { PageHeader } from "@/components/data/page-header";
import { StatusBadge } from "@/components/data/status-badge";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Panel, PanelHeader } from "@/components/ui/card";
import { AcceptPaymentButton } from "@/components/admin/payments/accept-payment-button";
import { PROVIDER_LABELS, PURPOSE_LABELS, STATUS_MEANINGS, paymentMethodText } from "@/components/admin/payments/labels";
import { PaymentEvents, PaymentRefunds } from "@/components/admin/payments/payment-parts";
import { RefundDialog } from "@/components/admin/payments/refund-dialog";

type Params = Promise<{ id: string }>;

/** One read per request, shared by the metadata and the page. */
const loadPayment = cache((id: string) => getPaymentForStaff(id));

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const user = await getCurrentUserFresh();
  if (!can(user, "payment:read")) return { title: "Payment" };
  const payment = await loadPayment(id);
  return { title: payment ? `Payment ${payment.reference}` : "Payment not found" };
}

const linkClasses = "inline-flex min-h-11 items-center gap-1 text-sm font-medium text-espresso underline decoration-line-strong underline-offset-4 hover:decoration-espresso";

export default async function AdminPaymentPage({ params }: { params: Params }) {
  const { id } = await params;
  const user = await requireStaff("payment:read", `/admin/payments/${encodeURIComponent(id)}`);
  const payment = await loadPayment(id);
  if (!payment) notFound();
  const context = await getPaymentOrderContext(payment.orderId);

  const order = payment.order;
  const configured = paymentsConfigured();
  const inFlight = payment.refunds.filter((refund) => refund.status === "REQUESTED" || refund.status === "PENDING").reduce((total, refund) => total + refund.amount, 0);
  const orderClosed = order.status === "CANCELLED" || order.status === "EXPIRED";
  const sameCurrency = !context || context.currency === payment.currency;

  // Accepting a held payment: only while it waits for review and something actually arrived.
  const reviewable = payment.status === "NEEDS_REVIEW" && payment.amountReceived > 0;
  const canAccept = reviewable && can(user, "payment:record_manual");
  const owedBefore = Math.max(0, order.total - (order.amountPaid - order.amountRefunded));
  const neededToConfirm = Math.max(0, (context?.depositRequired ?? order.total) - (order.amountPaid - order.amountRefunded));

  // Refunds: Paystack payments need the provider; payments recorded by hand are settled by hand.
  const canRefund = can(user, "refund:create");
  const needsProvider = payment.provider === "PAYSTACK";
  const refundBlocked = needsProvider && !configured;

  const method = paymentMethodText(payment);
  const details: DefinitionItem[] = [
    { label: "Asked for", value: <Money amount={payment.amount} /> },
    {
      label: "Received",
      value: payment.amountReceived > 0 ? <Money amount={payment.amountReceived} className="font-semibold" /> : <span className="text-muted">Nothing yet</span>,
    },
  ];
  if (payment.amountRefunded > 0) details.push({ label: "Refunded", value: <Money amount={payment.amountRefunded} /> });
  if (inFlight > 0) details.push({ label: "Refund in progress", value: <Money amount={inFlight} /> });
  if (payment.status === "SUCCEEDED" || payment.status === "NEEDS_REVIEW") details.push({ label: "Can still be refunded", value: <Money amount={payment.refundable} /> });
  if (payment.fees !== null) details.push({ label: "Provider fee", value: <Money amount={payment.fees} /> });
  details.push(
    { label: "Currency", value: payment.currency },
    { label: "Provider", value: PROVIDER_LABELS[payment.provider] },
    { label: "For", value: `${PURPOSE_LABELS[payment.purpose]} (attempt ${payment.attempt})` },
  );
  if (method) details.push({ label: "Method", value: method });
  details.push({
    label: "Our reference",
    value: (
      <span className="flex min-w-0 flex-col items-start gap-1">
        <span className="break-anywhere">{payment.reference}</span>
        <CopyButton value={payment.reference} label="Copy reference" size="sm" className="min-h-11" />
      </span>
    ),
  });
  if (payment.providerTransactionId) details.push({ label: "Paystack transaction", value: payment.providerTransactionId });
  details.push({ label: "Started", value: formatInstant(payment.createdAt) });
  if (payment.paidAt) details.push({ label: payment.status === "NOT_REQUIRED" ? "Settled" : "Paid", value: formatInstant(payment.paidAt) });
  details.push({ label: "Last updated", value: `${formatInstant(payment.updatedAt)} (${formatRelative(payment.updatedAt)})` });
  if (payment.recordedByName) details.push({ label: "Recorded by", value: payment.recordedByName });
  if (payment.note) details.push({ label: "Note", value: <span className="whitespace-pre-line">{payment.note}</span> });

  // Money given back is not asked for again, so after a refund only what never arrived is still to pay.
  const stillToPay = orderClosed ? 0 : order.amountRefunded > 0 ? Math.max(0, order.total - order.amountPaid) : order.balanceDue;

  const customerHref = context?.userId && context.accountIsCustomer && can(user, "customer:read") ? `/admin/customers/${context.userId}` : null;

  let refundControl: ReactNode = null;
  if (!canRefund) {
    refundControl = null;
  } else if (payment.refundable > 0 && refundBlocked) {
    refundControl = (
      <Alert tone="warning" title="Refunds through Paystack are unavailable">
        Online payments are not configured, so this Paystack payment cannot be refunded from here. Refund it from the Paystack dashboard once it is set up, or return the money directly.
      </Alert>
    );
  } else if (payment.refundable > 0) {
    refundControl = <RefundDialog paymentId={payment.id} orderNumber={order.orderNumber} refundable={payment.refundable} refundDue={payment.refundDue} manual={payment.provider === "MANUAL"} />;
  }

  const refundNote =
    payment.status !== "SUCCEEDED" && payment.status !== "NEEDS_REVIEW"
      ? null
      : payment.refundable === 0 && inFlight > 0
        ? `A refund of ${formatMoney(inFlight)} is in progress; nothing else can be refunded until it finishes or fails.`
        : payment.refundable === 0 && payment.amountReceived > 0
          ? "This payment has been refunded in full."
          : null;

  return (
    <div className="min-w-0">
      <PageHeader
        eyebrow="Payment"
        title={payment.reference}
        description={`${PURPOSE_LABELS[payment.purpose]} for order ${order.orderNumber}, started ${formatInstant(payment.createdAt)} (${formatRelative(payment.createdAt)}).`}
        backHref="/admin/payments"
        backLabel="All payments"
      />

      <div className="-mt-2 mb-6 flex min-w-0 flex-wrap gap-2 sm:mb-8">
        <StatusBadge kind="payment" status={payment.status} />
        <Badge tone="neutral">{PROVIDER_LABELS[payment.provider]}</Badge>
        {payment.refundDue > 0 ? <Badge tone="warning">{formatMoney(payment.refundDue)} to give back</Badge> : null}
      </div>

      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_23rem]">
        {/* ── Main column ── */}
        <div className="grid min-w-0 content-start gap-6">
          <Panel>
            <PanelHeader title="Where this payment stands" />
            <div className="grid min-w-0 gap-4">
              <p className="text-cocoa">{STATUS_MEANINGS[payment.status]}</p>
              {payment.reviewReason ? (
                payment.status === "NEEDS_REVIEW" ? (
                  <Alert tone="warning" title="Why it was held">
                    <span className="break-anywhere">{payment.reviewReason}</span>
                  </Alert>
                ) : (
                  <p className="text-sm break-anywhere text-cocoa">Held for review earlier: {payment.reviewReason}</p>
                )
              ) : null}
              {payment.refundDue > 0 ? (
                <Alert tone="warning" title={`${formatMoney(payment.refundDue)} should go back to the customer`}>
                  More arrived than the order needed, the order was already paid, or the order is closed. Refund it below, or contact the customer first.
                </Alert>
              ) : null}
              {payment.failureReason && payment.status !== "SUCCEEDED" ? <p className="text-sm break-anywhere text-cocoa">Reason given: {payment.failureReason}</p> : null}

              {reviewable && !can(user, "payment:record_manual") ? <p className="text-sm text-muted">A manager or admin can accept this payment.</p> : null}
              {reviewable && !sameCurrency ? (
                <Alert tone="info">This payment is in {payment.currency} but the order is in {context?.currency}, so it cannot be accepted. Refund it instead.</Alert>
              ) : null}

              {(canAccept && sameCurrency) || refundControl ? (
                <div className="flex min-w-0 flex-col gap-3 2xs:flex-row 2xs:flex-wrap 2xs:items-start">
                  {canAccept && sameCurrency ? (
                    <AcceptPaymentButton
                      paymentId={payment.id}
                      orderNumber={order.orderNumber}
                      received={payment.amountReceived}
                      awaitingPayment={order.status === "PENDING_PAYMENT"}
                      stillNeededToConfirm={neededToConfirm}
                      owedBefore={owedBefore}
                      orderClosed={orderClosed}
                    />
                  ) : null}
                  {refundControl}
                </div>
              ) : null}
              {refundNote ? <p className="text-sm text-muted">{refundNote}</p> : null}
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Details" />
            <DefinitionList items={details} />
          </Panel>

          <Panel>
            <PanelHeader title="Refunds" description={payment.refunds.length ? `${payment.refunds.length} on this payment, newest first.` : undefined} />
            <PaymentRefunds refunds={payment.refunds} />
          </Panel>

          <Panel>
            <PanelHeader title="Timeline" description="Messages from Paystack and checks we made, newest first." />
            <PaymentEvents events={payment.events} />
          </Panel>
        </div>

        {/* ── Side column ── */}
        <div className="grid min-w-0 content-start gap-6">
          <Panel>
            <PanelHeader title="Order" />
            <div className="grid min-w-0 gap-3">
              <Link href={`/admin/orders/${order.id}`} className={`${linkClasses} w-fit text-base`}>
                {order.orderNumber}
                <ArrowUpRight aria-hidden="true" className="size-4" />
              </Link>
              <div className="flex min-w-0 flex-wrap gap-2">
                <StatusBadge kind="order" status={order.status} size="sm" />
                <StatusBadge kind="orderPayment" status={order.paymentStatus} size="sm" />
              </div>
              <DefinitionList
                items={[
                  { label: "Total", value: <Money amount={order.total} /> },
                  { label: "Paid", value: <Money amount={order.amountPaid} /> },
                  ...(order.amountRefunded > 0 ? [{ label: "Refunded", value: <Money amount={order.amountRefunded} /> }] : []),
                  { label: "Still to pay", value: stillToPay > 0 ? <Money amount={stillToPay} className="font-semibold" /> : "Nothing" },
                ]}
              />
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Customer" />
            <div className="grid min-w-0 gap-1 text-sm">
              <p className="font-semibold break-anywhere text-espresso">{order.customerName}</p>
              <a href={`mailto:${order.customerEmail}`} className="w-fit max-w-full break-anywhere text-espresso underline decoration-line-strong underline-offset-4 hover:decoration-espresso">
                {order.customerEmail}
              </a>
              {order.customerPhone ? (
                <a href={`tel:${order.customerPhone}`} className="w-fit text-espresso underline decoration-line-strong underline-offset-4 hover:decoration-espresso">
                  {formatPhone(order.customerPhone)}
                </a>
              ) : null}
            </div>
            <div className="mt-3 border-t border-line pt-3 text-sm">
              {customerHref ? (
                <Link href={customerHref} className={linkClasses}>
                  Open customer
                  <ArrowUpRight aria-hidden="true" className="size-4" />
                </Link>
              ) : context?.userId && context.accountIsCustomer ? (
                <p className="text-cocoa">Ordered with an account.</p>
              ) : context?.userId ? (
                <p className="text-cocoa">Ordered from a staff account.</p>
              ) : (
                <p className="text-cocoa">Guest checkout: no account.</p>
              )}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
