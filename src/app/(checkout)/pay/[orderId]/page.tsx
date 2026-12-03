import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Ban, CircleCheck, Clock, CreditCard, Hourglass } from "lucide-react";
import { formatInstant } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { getCurrentUser } from "@/server/auth/session";
import { readParam, type SearchParams } from "@/modules/analytics/params";
import { loadOrderByLink } from "@/modules/account/order-pages";
import { getBakeryContact } from "@/modules/custom-orders";
import type { OrderView } from "@/modules/orders/types";
import { paymentsConfigured } from "@/modules/payments";
import { ArrowLink } from "@/components/brand/arrow-button";
import { FitLabel } from "@/components/checkout/fit-label";
import { FulfilmentDetails, OrderPanel, OrderPayments } from "@/components/checkout/order-details";
import { OrderLinkProblem } from "@/components/checkout/order-link-problem";
import { PayButton } from "@/components/checkout/pay-button";
import { PaymentPoller } from "@/components/checkout/payment-poller";
import { StatusHero } from "@/components/checkout/status-hero";
import { BakeryContactLinks } from "@/components/custom-orders/contact-links";
import { OrderItems, OrderTotals } from "@/components/orders/order-parts";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Pay for your order", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Paying for an order after checkout (ARCHITECTURE §6.2): a retry after a failed or abandoned
 * attempt, the deposit on an accepted quotation, or the balance on a deposit order. Opened by the
 * order's owner or through its private link; the amount always comes from the order.
 */

type Due = "deposit" | "balance" | "full";

function dueKind(order: OrderView): Due {
  if (order.status !== "PENDING_PAYMENT") return "balance";
  return order.depositRequired !== null && order.amountDueNow < order.balanceDue ? "deposit" : "full";
}

const DUE_COPY: Record<Due, { title: string; label: string; button: string }> = {
  deposit: { title: "Pay your deposit", label: "Deposit due now", button: "Pay the deposit" },
  balance: { title: "Pay your balance", label: "Balance due", button: "Pay the balance" },
  full: { title: "Complete your payment", label: "Amount due", button: "Pay now" },
};

function OrderSummary({ order }: { order: OrderView }) {
  return (
    <OrderPanel title="Your order">
      <OrderItems items={order.items} />
      <OrderTotals order={order} className="mt-5 border-t border-line pt-5" />
    </OrderPanel>
  );
}

function Layout({ order, main }: { order: OrderView; main: ReactNode }) {
  return (
    <div className="mt-6 grid gap-6 sm:mt-8 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
      <div className="flex min-w-0 flex-col gap-6">
        {main}
        <OrderSummary order={order} />
      </div>
      <div className="flex min-w-0 flex-col gap-6">
        <OrderPanel title="When and how">
          <FulfilmentDetails order={order} />
        </OrderPanel>
        {order.payments.length ? (
          <OrderPanel title="Payments">
            <OrderPayments payments={order.payments} refunds={order.refunds} />
          </OrderPanel>
        ) : null}
      </div>
    </div>
  );
}

export default async function PayPage({ params, searchParams }: { params: Promise<{ orderId: string }>; searchParams: Promise<SearchParams> }) {
  const [{ orderId }, query] = await Promise.all([params, searchParams]);
  const token = readParam(query, "t") || null;
  const user = await getCurrentUser();
  const order = await loadOrderByLink({ orderId }, { userId: user?.id ?? null, token });
  if (!order) return <OrderLinkProblem signedIn={Boolean(user)} returnTo={`/pay/${encodeURIComponent(orderId)}${token ? `?t=${encodeURIComponent(token)}` : ""}`} title="We could not open this payment link" />;

  const eyebrow = `Order ${order.orderNumber}`;
  const trackHref = user && order.userId === user.id ? `/account/orders/${order.id}` : order.trackPath;
  const custom = order.source === "QUOTATION";
  const expired = order.status === "EXPIRED" || (order.status === "PENDING_PAYMENT" && order.expiresAt !== null && order.expiresAt.getTime() <= Date.now());

  if (order.status === "CANCELLED") {
    return (
      <div className="container-page py-8 sm:py-12">
        <StatusHero tone="neutral" icon={<Ban />} eyebrow={eyebrow} title="This order was cancelled">
          <p>There is nothing to pay. If you paid for it before it was cancelled, we will be in touch about your refund.</p>
        </StatusHero>
        <div className="mt-6 flex flex-col gap-2 2xs:flex-row 2xs:flex-wrap">
          <ArrowLink href={custom ? "/custom-order" : "/shop"}>{custom ? <FitLabel short="New request" full="Start a new request" /> : "Browse the shop"}</ArrowLink>
          <Button asChild variant="secondary">
            <Link href="/contact">Contact us</Link>
          </Button>
        </div>
        <Layout order={order} main={null} />
      </div>
    );
  }

  if (expired) {
    return (
      <div className="container-page py-8 sm:py-12">
        <StatusHero tone="neutral" icon={<Clock />} eyebrow={eyebrow} title="The time to pay for this order has passed">
          <p>
            We hold an unpaid order for a limited time so its date and stock stay free for others, and this one was released
            {order.expiresAt ? <> on {formatInstant(order.expiresAt)}</> : null}. If money left your account, contact us and we will sort it out.
          </p>
        </StatusHero>
        <div className="mt-6 flex flex-col gap-2 2xs:flex-row 2xs:flex-wrap">
          <ArrowLink href={custom ? "/custom-order" : "/shop"}>{custom ? <FitLabel short="New request" full="Start a new request" /> : "Order again"}</ArrowLink>
          <Button asChild variant="secondary">
            <Link href="/contact">Contact us</Link>
          </Button>
        </div>
        <Layout order={order} main={null} />
      </div>
    );
  }

  const underReview = order.status === "PENDING_PAYMENT" && order.payments.some((payment) => payment.status === "NEEDS_REVIEW");
  if (underReview) {
    return (
      <div className="container-page py-8 sm:py-12">
        <StatusHero tone="warning" icon={<Hourglass />} eyebrow={eyebrow} title="We are checking your payment">
          <p>
            We received a payment for this order, but it did not match the amount due. Our team will look at it and contact you at{" "}
            <span className="font-medium break-anywhere text-espresso">{order.customerEmail}</span>. Please do not pay again in the meantime.
          </p>
        </StatusHero>
        <Layout order={order} main={null} />
      </div>
    );
  }

  if (order.amountDueNow <= 0) {
    return (
      <div className="container-page py-8 sm:py-12">
        <StatusHero tone="success" icon={<CircleCheck />} eyebrow={eyebrow} title="Nothing left to pay">
          <p>{order.paymentStatus === "PAID" ? "This order is paid in full. Thank you." : "There is no payment due on this order right now."}</p>
        </StatusHero>
        <div className="mt-6 flex flex-col gap-2 2xs:flex-row 2xs:flex-wrap">
          <ArrowLink href={trackHref}>Track your order</ArrowLink>
        </div>
        <Layout order={order} main={null} />
      </div>
    );
  }

  const kind = dueKind(order);
  const copy = DUE_COPY[kind];
  const configured = paymentsConfigured();
  const contact = configured ? null : await getBakeryContact();
  const inFlight = order.payments.find((payment) => payment.status === "PENDING");
  const last = order.payments.at(-1);
  const lastFailed = last?.status === "FAILED" ? last : null;

  return (
    <div className="container-page py-8 sm:py-12">
      <StatusHero tone="info" icon={<CreditCard />} eyebrow={eyebrow} title={copy.title}>
        {kind === "balance" ? (
          <p>Your order is confirmed. Pay the remaining balance whenever you are ready.</p>
        ) : (
          <p>
            {kind === "deposit" ? "Pay the deposit to confirm your order and secure your date." : "Pay to confirm your order."}
            {order.expiresAt ? <> We hold it for you until {formatInstant(order.expiresAt)}.</> : null}
          </p>
        )}
      </StatusHero>

      <Layout
        order={order}
        main={
          <section aria-labelledby="pay-now-title" className="min-w-0 rounded-card bg-white p-4 shadow-card 2xs:p-5 sm:p-7">
            <h2 id="pay-now-title" className="text-h3">
              {copy.label}
            </h2>
            <p className="price-figures mt-2 text-3xl break-anywhere text-espresso">{formatMoney(order.amountDueNow)}</p>
            {kind === "deposit" ? (
              <p className="mt-1 text-sm text-cocoa">
                of <span className="price-figures">{formatMoney(order.total)}</span>. The balance of <span className="price-figures">{formatMoney(order.balanceDue - order.amountDueNow)}</span> is paid later.
              </p>
            ) : kind === "balance" ? (
              <p className="mt-1 text-sm text-cocoa">
                You have paid <span className="price-figures">{formatMoney(order.amountPaid - order.amountRefunded)}</span> of <span className="price-figures">{formatMoney(order.total)}</span>.
              </p>
            ) : null}

            {lastFailed ? (
              <Alert tone="warning" className="mt-5" title="Your last attempt did not go through">
                {lastFailed.failureReason ?? "Nothing was charged for it."} You can try again below.
              </Alert>
            ) : null}
            {inFlight ? (
              <div className="mt-5 flex flex-col gap-3 rounded-control bg-ivory p-3.5">
                <p className="text-sm text-cocoa">
                  You started a payment on {formatInstant(inFlight.createdAt)}. If you finished paying, check again before paying a second time.
                </p>
                <PaymentPoller auto={false} />
              </div>
            ) : null}

            <div className="mt-6">
              {configured ? (
                <PayButton orderId={order.id} token={token} label={`${copy.button} of ${formatMoney(order.amountDueNow)}`} />
              ) : (
                <Alert tone="info" title="Online payment is not available right now">
                  Please contact us to complete your payment. Your order is saved.
                  <BakeryContactLinks contact={contact} className="mt-3" />
                </Alert>
              )}
            </div>
          </section>
        }
      />
    </div>
  );
}
