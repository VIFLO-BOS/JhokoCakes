import Link from "next/link";
import { CircleAlert, CircleCheck, Clock, Hourglass, Package, UserPlus } from "lucide-react";
import type { ReactNode } from "react";
import { formatInstant } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { OrderView, PaymentView } from "@/modules/orders/types";
import { ArrowLink } from "@/components/brand/arrow-button";
import { FulfilmentDetails, OrderPanel } from "@/components/checkout/order-details";
import { PaymentPoller } from "@/components/checkout/payment-poller";
import { OrderItems, OrderProgress, OrderTotals } from "@/components/orders/order-parts";
import { Button } from "@/components/ui/button";

/**
 * What the customer sees after paying (or trying to): confirmed, still processing, under review,
 * failed, or closed. The state always comes from the stored order, never from the address.
 */

type State = "confirmed" | "pending" | "review" | "failed" | "closed";

const CONFIRMED_STATUSES: readonly OrderView["status"][] = ["CONFIRMED", "IN_PRODUCTION", "READY_FOR_PICKUP", "OUT_FOR_DELIVERY", "COMPLETED"];

function stateOf(order: OrderView, attempt: PaymentView["status"] | null): State {
  if (CONFIRMED_STATUSES.includes(order.status)) return "confirmed";
  if (order.status === "CANCELLED" || order.status === "EXPIRED") return "closed";
  if (order.payments.some((payment) => payment.status === "NEEDS_REVIEW")) return "review";
  if (attempt === "FAILED" || attempt === "ABANDONED" || attempt === "EXPIRED") return "failed";
  if (attempt === null && order.payments.at(-1)?.status === "FAILED") return "failed";
  return "pending";
}

function Hero({ tone, icon, eyebrow, title, children }: { tone: "success" | "warning" | "danger" | "neutral"; icon: ReactNode; eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <header className="flex flex-col items-start gap-4">
      <span
        aria-hidden
        className={cn(
          "grid size-14 place-items-center rounded-full [&_svg]:size-7",
          tone === "success" && "bg-success-soft text-success",
          tone === "warning" && "bg-warning-soft text-warning",
          tone === "danger" && "bg-danger-soft text-danger",
          tone === "neutral" && "bg-ivory-deep text-cocoa",
        )}
      >
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-eyebrow break-anywhere text-champagne-ink">{eyebrow}</p>
        <h1 className="text-h1 mt-2 break-anywhere">{title}</h1>
        {children ? <div className="text-body-lg mt-3 max-w-[60ch] text-cocoa">{children}</div> : null}
      </div>
    </header>
  );
}

function OrderSummaryPanel({ order }: { order: OrderView }) {
  return (
    <OrderPanel title="Your order">
      <OrderItems items={order.items} />
      <OrderTotals order={order} className="mt-5 border-t border-line pt-5" />
    </OrderPanel>
  );
}

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

export function OrderConfirmation({ order, attempt, signedIn, ownsOrder }: { order: OrderView; attempt: PaymentView["status"] | null; signedIn: boolean; ownsOrder: boolean }) {
  const state = stateOf(order, attempt);
  const eyebrow = `Order ${order.orderNumber}`;
  const accountHref = ownsOrder ? `/account/orders/${order.id}` : null;
  const inFlight = attempt === "PENDING" || attempt === "INITIATED" || order.payments.some((payment) => payment.status === "PENDING");

  if (state === "confirmed") {
    const balance = order.amountDueNow > 0;
    return (
      <div className="flex flex-col gap-6 sm:gap-8">
        <Hero tone="success" icon={<CircleCheck />} eyebrow={eyebrow} title={`Thank you, ${firstName(order.customerName)}`}>
          <p>
            Your order is confirmed and in our schedule. We have sent the details to <span className="font-medium break-anywhere text-espresso">{order.customerEmail}</span>.
          </p>
        </Hero>

        <OrderPanel title="Progress">
          <OrderProgress order={order} />
        </OrderPanel>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
          <OrderSummaryPanel order={order} />
          <div className="flex min-w-0 flex-col gap-6">
            <OrderPanel title="When and how">
              <FulfilmentDetails order={order} />
            </OrderPanel>
            <OrderPanel title="Keep track">
              <p className="text-sm text-cocoa">Follow your order as it is prepared{order.fulfilmentMethod === "DELIVERY" ? " and sent out" : ""}. We will also email you at each step.</p>
              <div className="mt-4 flex flex-col gap-2">
                <ArrowLink href={accountHref ?? order.trackPath} fullWidth>
                  {accountHref ? "View in your account" : "Track your order"}
                </ArrowLink>
                {balance ? (
                  <Button asChild variant="secondary" fullWidth>
                    <Link href={order.payPath}>Pay the balance of {formatMoney(order.amountDueNow)}</Link>
                  </Button>
                ) : null}
                <Button asChild variant="ghost" fullWidth>
                  <Link href="/shop">Continue shopping</Link>
                </Button>
              </div>
            </OrderPanel>
            {!signedIn ? (
              <OrderPanel title="Save your details">
                <p className="flex gap-2.5 text-sm text-cocoa">
                  <UserPlus className="mt-0.5 size-4 shrink-0 text-champagne-ink" aria-hidden />
                  <span>
                    Create an account with <span className="font-medium break-anywhere text-espresso">{order.customerEmail}</span> to check out faster and see this order in your history once your email is verified.
                  </span>
                </p>
                <Button asChild variant="secondary" fullWidth className="mt-4">
                  <Link href={`/register?email=${encodeURIComponent(order.customerEmail)}&next=${encodeURIComponent("/account/orders")}`}>Create an account</Link>
                </Button>
              </OrderPanel>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  if (state === "closed") {
    const cancelled = order.status === "CANCELLED";
    return (
      <div className="flex flex-col gap-6 sm:gap-8">
        <Hero tone="neutral" icon={<Package />} eyebrow={eyebrow} title={cancelled ? "This order was cancelled" : "This order was not completed"}>
          <p>
            {cancelled
              ? "It will not be prepared. If you paid for it, we will be in touch about your refund."
              : "The payment did not arrive within the time we hold an order, so it was released. If money left your account, contact us and we will sort it out."}
          </p>
        </Hero>
        <div className="flex flex-col gap-2 2xs:flex-row 2xs:flex-wrap">
          <ArrowLink href="/shop">Order again</ArrowLink>
          <Button asChild variant="secondary">
            <Link href="/contact">Contact us</Link>
          </Button>
        </div>
        <OrderSummaryPanel order={order} />
      </div>
    );
  }

  if (state === "review") {
    return (
      <div className="flex flex-col gap-6 sm:gap-8">
        <Hero tone="warning" icon={<Hourglass />} eyebrow={eyebrow} title="We are checking your payment">
          <p>We received a payment for this order, but it did not match the amount due. Our team will look at it and contact you at {order.customerEmail}. There is no need to pay again.</p>
        </Hero>
        <OrderSummaryPanel order={order} />
      </div>
    );
  }

  if (state === "failed") {
    const reason = order.payments.at(-1)?.failureReason;
    return (
      <div className="flex flex-col gap-6 sm:gap-8">
        <Hero tone="danger" icon={<CircleAlert />} eyebrow={eyebrow} title="Your payment did not go through">
          <p>
            {reason ? `${reason} ` : ""}Nothing has been charged for this attempt. Your order is saved
            {order.expiresAt ? <> until {formatInstant(order.expiresAt, "time")}</> : null}, so you can try again.
          </p>
        </Hero>
        <div className="flex flex-col gap-2 2xs:flex-row 2xs:flex-wrap">
          <ArrowLink href={order.payPath} size="lg">
            Try paying again
          </ArrowLink>
          <Button asChild variant="secondary" size="lg">
            <Link href="/contact">Get help</Link>
          </Button>
        </div>
        <OrderSummaryPanel order={order} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <Hero tone="warning" icon={<Clock />} eyebrow={eyebrow} title={inFlight ? "Waiting for your payment" : "Your order is waiting for payment"}>
        <p>
          {inFlight
            ? "We have not had confirmation from the payment service yet. Card payments usually take a few seconds; bank transfers can take a few minutes."
            : "We have saved your order, but no payment has reached us yet."}
          {order.expiresAt ? <> We hold the order until {formatInstant(order.expiresAt, "time")}.</> : null}
        </p>
      </Hero>
      <div className="rounded-card bg-white p-4 shadow-card 2xs:p-5 sm:p-7">
        {inFlight ? <PaymentPoller auto /> : <p className="text-sm text-cocoa">Pay now to confirm your order. If you have just paid, check again.</p>}
        <div className="mt-5 flex flex-col gap-2 border-t border-line pt-5 2xs:flex-row 2xs:flex-wrap">
          <ArrowLink href={order.payPath}>{inFlight ? "Return to payment" : `Pay ${formatMoney(order.amountDueNow)}`}</ArrowLink>
          {!inFlight ? <PaymentPoller auto={false} /> : null}
        </div>
      </div>
      <OrderSummaryPanel order={order} />
    </div>
  );
}
