import { CircleAlert, CircleCheck, Clock, Hourglass, Package, UserPlus } from "lucide-react";
import { formatInstant } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { OrderView, PaymentView } from "@/modules/orders/types";
import { FulfilmentDetails, OrderPanel } from "@/components/checkout/order-details";
import { PaymentPoller } from "@/components/checkout/payment-poller";
import { StatusHero } from "@/components/checkout/status-hero";
import { PANEL } from "@/components/checkout/styles";
import { PillLink } from "@/components/noir/pill-button";
import { OrderItems, OrderProgress, OrderTotals } from "@/components/orders/order-parts";
import { Alert } from "@/components/ui/alert";

/**
 * What the customer sees after paying (or trying to): confirmed, still processing, under review,
 * failed, or closed. The state always comes from the stored order and the provider's answer,
 * never from the address.
 */

type State = "confirmed" | "pending" | "review" | "failed" | "closed";

const CONFIRMED_STATUSES: readonly OrderView["status"][] = ["CONFIRMED", "IN_PRODUCTION", "READY_FOR_PICKUP", "OUT_FOR_DELIVERY", "COMPLETED"];
const IN_FLIGHT: readonly (PaymentView["status"] | null)[] = ["PENDING", "INITIATED"];
const DID_NOT_GO_THROUGH: readonly (PaymentView["status"] | null)[] = ["FAILED", "EXPIRED", "ABANDONED"];

const STACK = "flex flex-col gap-6 sm:gap-8";
const ACTIONS = "flex flex-col gap-3 xs:flex-row xs:flex-wrap";
const STRONG = "font-medium break-anywhere text-fg";

function stateOf(order: OrderView, attempt: PaymentView["status"] | null): State {
  if (CONFIRMED_STATUSES.includes(order.status)) return "confirmed";
  if (order.status === "CANCELLED" || order.status === "EXPIRED") return "closed";
  if (order.payments.some((payment) => payment.status === "NEEDS_REVIEW")) return "review";
  if (attempt === "FAILED" || attempt === "EXPIRED") return "failed";
  // Closing the payment page without paying is not a failure: the order simply still waits for payment.
  if (attempt === "ABANDONED") return "pending";
  if (attempt === null && order.payments.at(-1)?.status === "FAILED") return "failed";
  return "pending";
}

/** The order summary carries the one glow of these pages, at its foot. */
function OrderSummaryPanel({ order }: { order: OrderView }) {
  return (
    <OrderPanel title="Your order" glow>
      <OrderItems items={order.items} />
      <OrderTotals order={order} className="mt-5 border-t border-hair-10 pt-5" />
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
  const inFlight = IN_FLIGHT.includes(attempt) || order.payments.some((payment) => payment.status === "PENDING");

  if (state === "confirmed") {
    const balance = order.amountDueNow > 0;
    const balanceAttemptFailed = balance && DID_NOT_GO_THROUGH.includes(attempt);
    const balanceAttemptPending = balance && IN_FLIGHT.includes(attempt);
    return (
      <div className={STACK}>
        <StatusHero tone="success" icon={<CircleCheck />} eyebrow={eyebrow} title={`Thank you, ${firstName(order.customerName)}`}>
          <p>
            Your order is confirmed and in our schedule. We have sent the details to <span className={STRONG}>{order.customerEmail}</span>.
          </p>
          {balance ? (
            <p className="mt-2">
              A balance of <span className="price-figures text-fg">{formatMoney(order.amountDueNow)}</span> remains. You can pay it from here or from the link in your order email.
            </p>
          ) : null}
        </StatusHero>

        {balanceAttemptFailed ? (
          <Alert tone="danger" role="alert" title="Your balance payment did not go through">
            Nothing was charged for that attempt, and your order stays confirmed. You can try again whenever you are ready.
          </Alert>
        ) : null}
        {balanceAttemptPending ? (
          <div className={PANEL}>
            <p className="mb-4 font-medium text-fg">We are waiting to hear about your balance payment.</p>
            <PaymentPoller auto />
          </div>
        ) : null}

        <OrderPanel title="Progress">
          <OrderProgress order={order} />
        </OrderPanel>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
          <OrderSummaryPanel order={order} />
          <div className="flex min-w-0 flex-col gap-6">
            <OrderPanel title="When and how">
              <FulfilmentDetails order={order} />
            </OrderPanel>
            <OrderPanel title="Keep track" className="no-print">
              <p className="text-[0.9375rem] text-fg-80">Follow your order as it is prepared{order.fulfilmentMethod === "DELIVERY" ? " and sent out" : ""}. We will also email you at each step.</p>
              <div className="mt-4 flex flex-col gap-3">
                <PillLink href={accountHref ?? order.trackPath} full="always">
                  {accountHref ? "View in your account" : "Track your order"}
                </PillLink>
                {balance ? (
                  <PillLink href={order.payPath} variant="outline" full="always">
                    Pay the balance
                  </PillLink>
                ) : null}
                <PillLink href="/shop" variant="ghost" full="always">
                  Continue shopping
                </PillLink>
              </div>
            </OrderPanel>
            {!signedIn ? (
              <OrderPanel title="Save your details" className="no-print">
                <p className="flex gap-2.5 text-[0.9375rem] text-fg-80">
                  <UserPlus className="mt-0.5 size-4 shrink-0 text-gold-bright" aria-hidden />
                  <span className="min-w-0">
                    Create an account with <span className={STRONG}>{order.customerEmail}</span> to check out faster and see this order in your history once your email is verified.
                  </span>
                </p>
                <PillLink href={`/register?email=${encodeURIComponent(order.customerEmail)}&next=${encodeURIComponent("/account/orders")}`} variant="outline" full="always" className="mt-4">
                  Create an account
                </PillLink>
              </OrderPanel>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  if (state === "closed") {
    const cancelled = order.status === "CANCELLED";
    const custom = order.source === "QUOTATION";
    return (
      <div className={STACK}>
        <StatusHero tone="neutral" icon={<Package />} eyebrow={eyebrow} title={cancelled ? "This order was cancelled" : "This order was not completed"}>
          <p>
            {cancelled
              ? "It will not be prepared. If you paid for it, we will be in touch about your refund."
              : "The payment did not arrive within the time we hold an order, so it was released. If money left your account, contact us and we will sort it out."}
          </p>
        </StatusHero>
        <div className={cn(ACTIONS, "no-print")}>
          <PillLink href={custom ? "/custom-order" : "/shop"}>{custom ? "Start a new request" : "Order again"}</PillLink>
          <PillLink href="/contact" variant="outline">
            Contact us
          </PillLink>
        </div>
        <OrderSummaryPanel order={order} />
      </div>
    );
  }

  if (state === "review") {
    return (
      <div className={STACK}>
        <StatusHero tone="warning" icon={<Hourglass />} eyebrow={eyebrow} title="We are checking your payment">
          <p>
            We received a payment for this order, but it did not match the amount due. Our team will look at it and contact you at <span className={STRONG}>{order.customerEmail}</span>. There is no need to pay again.
          </p>
        </StatusHero>
        <OrderSummaryPanel order={order} />
      </div>
    );
  }

  if (state === "failed") {
    const reason = order.payments.at(-1)?.failureReason;
    return (
      <div className={STACK}>
        <StatusHero tone="danger" icon={<CircleAlert />} eyebrow={eyebrow} title="Your payment did not go through">
          <p>
            {reason ? `${reason} ` : ""}Nothing has been charged for this attempt. Your order is saved
            {order.expiresAt ? <> until {formatInstant(order.expiresAt)}</> : null}, so you can try again.
          </p>
        </StatusHero>
        <div className={cn(ACTIONS, "no-print")}>
          <PillLink href={order.payPath}>Try again</PillLink>
          <PillLink href="/contact" variant="outline">
            Get help
          </PillLink>
        </div>
        <OrderSummaryPanel order={order} />
      </div>
    );
  }

  const abandoned = attempt === "ABANDONED" && !inFlight;
  return (
    <div className={STACK}>
      <StatusHero tone="warning" icon={<Clock />} eyebrow={eyebrow} title={inFlight ? "Waiting for your payment" : "Your order is waiting for payment"}>
        <p>
          {inFlight
            ? "We have not had confirmation from the payment service yet. Card payments usually take a few seconds; bank transfers can take a few minutes."
            : abandoned
              ? "You left the payment page before paying, so nothing has been charged. Your order is saved."
              : "We have saved your order, but no payment has reached us yet."}
          {order.expiresAt ? <> We hold the order until {formatInstant(order.expiresAt)}.</> : null}
        </p>
      </StatusHero>
      <div className={cn(PANEL, "no-print")}>
        {inFlight ? <PaymentPoller auto /> : <p className="text-[0.9375rem] text-fg-80">Pay now to confirm your order. If you have just paid, check again.</p>}
        <div className={cn(ACTIONS, "mt-5 border-t border-hair-10 pt-5")}>
          <PillLink href={order.payPath}>{inFlight ? "Return to payment" : `Pay ${formatMoney(order.amountDueNow)}`}</PillLink>
          {!inFlight ? <PaymentPoller auto={false} /> : null}
        </div>
      </div>
      <OrderSummaryPanel order={order} />
    </div>
  );
}
