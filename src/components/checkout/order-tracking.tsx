import Link from "next/link";
import { Ban, CakeSlice, CircleCheck, Clock, PackageCheck, Truck } from "lucide-react";
import type { ReactNode } from "react";
import { formatInstant } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { customerMessage } from "@/modules/orders/state";
import type { OrderView } from "@/modules/orders/types";
import { ArrowLink } from "@/components/brand/arrow-button";
import { FulfilmentDetails, OrderPanel, OrderPayments } from "@/components/checkout/order-details";
import { StatusHero, type StatusTone } from "@/components/checkout/status-hero";
import { StatusBadge } from "@/components/data/status-badge";
import { OrderHistory, OrderItems, OrderProgress, OrderTotals } from "@/components/orders/order-parts";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

/**
 * One order as its customer follows it: where it stands, what happens next, what was ordered,
 * how it arrives, what has been paid, and everything that has happened so far.
 */

const HEADLINES: Record<OrderView["status"], { title: string; tone: StatusTone; icon: ReactNode }> = {
  PENDING_PAYMENT: { title: "Waiting for payment", tone: "warning", icon: <Clock /> },
  CONFIRMED: { title: "Your order is confirmed", tone: "success", icon: <CircleCheck /> },
  IN_PRODUCTION: { title: "Your order is being prepared", tone: "info", icon: <CakeSlice /> },
  READY_FOR_PICKUP: { title: "Your order is ready to collect", tone: "success", icon: <PackageCheck /> },
  OUT_FOR_DELIVERY: { title: "Your order is on its way", tone: "info", icon: <Truck /> },
  COMPLETED: { title: "Your order is complete", tone: "success", icon: <CircleCheck /> },
  CANCELLED: { title: "This order was cancelled", tone: "neutral", icon: <Ban /> },
  EXPIRED: { title: "This order was not completed", tone: "neutral", icon: <Ban /> },
};

function sentence(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function OrderTracking({ order, accountHref }: { order: OrderView; accountHref: string | null }) {
  const headline = HEADLINES[order.status];
  const closed = order.status === "CANCELLED" || order.status === "EXPIRED";
  const awaitingPayment = order.status === "PENDING_PAYMENT" && order.amountDueNow > 0;
  const balanceDue = !closed && order.status !== "PENDING_PAYMENT" && order.amountDueNow > 0;
  // A payment held for review may already cover what is shown as due: ask before paying again.
  const inReview = order.payments.filter((payment) => payment.status === "NEEDS_REVIEW");
  const reviewNote = inReview.length ? (
    <p className="mt-2">
      {inReview.length === 1 ? "A payment you made is" : `${inReview.length} payments you made are`} being checked by our team. Please contact us before paying again so you are not charged twice.
    </p>
  ) : null;

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <div className="flex flex-col gap-4">
        <StatusHero tone={headline.tone} icon={headline.icon} eyebrow={`Order ${order.orderNumber}`} title={headline.title}>
          <p>{sentence(customerMessage(order.status, order.fulfilmentMethod))}</p>
          {!closed ? (
            <p className="mt-2">
              {order.fulfilmentMethod === "DELIVERY" ? "Delivery" : "Pickup"}: <span className="font-medium text-espresso">{order.scheduledLabel}</span>
            </p>
          ) : null}
          {order.status === "CANCELLED" && order.cancelReason ? <p className="mt-2 break-anywhere">Reason: {order.cancelReason}</p> : null}
        </StatusHero>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge kind="order" status={order.status} />
          <StatusBadge kind="orderPayment" status={order.paymentStatus} />
        </div>
      </div>

      {awaitingPayment ? (
        <Alert tone="warning" title={`${formatMoney(order.amountDueNow)} to pay`} action={<ArrowLink href={order.payPath}>Pay now</ArrowLink>}>
          We start on your order once payment arrives.
          {order.expiresAt ? <> We hold it until {formatInstant(order.expiresAt)}.</> : null}
          {reviewNote}
        </Alert>
      ) : null}
      {balanceDue ? (
        <Alert tone="info" title={`Balance of ${formatMoney(order.amountDueNow)} to pay`} action={<ArrowLink href={order.payPath}>Pay now</ArrowLink>}>
          Your order is confirmed. Pay the rest whenever you are ready.
          {reviewNote}
        </Alert>
      ) : null}

      <OrderPanel title="Progress">
        <OrderProgress order={order} />
      </OrderPanel>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          <OrderPanel title="What you ordered">
            <OrderItems items={order.items} />
            <OrderTotals order={order} className="mt-5 border-t border-line pt-5" />
          </OrderPanel>
          <OrderPanel title="History">
            {order.events.length ? <OrderHistory events={order.events} /> : <p className="text-sm text-muted">Nothing has happened yet.</p>}
          </OrderPanel>
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <OrderPanel title="When and how">
            <FulfilmentDetails order={order} />
          </OrderPanel>
          <OrderPanel title="Payments">
            <OrderPayments payments={order.payments} refunds={order.refunds} />
          </OrderPanel>
          <OrderPanel title="Need help?">
            <p className="text-sm text-cocoa">Questions about this order? Quote the order number and we will help.</p>
            <div className="mt-4 flex flex-col gap-2">
              {accountHref ? (
                <Button asChild variant="secondary" fullWidth>
                  <Link href={accountHref}>View in your account</Link>
                </Button>
              ) : null}
              <Button asChild variant="ghost" fullWidth>
                <Link href="/contact">Contact us</Link>
              </Button>
            </div>
          </OrderPanel>
        </div>
      </div>
    </div>
  );
}
