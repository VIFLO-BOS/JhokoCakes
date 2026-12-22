import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { formatInstant } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { requireUser } from "@/server/auth/session";
import { loadCustomerOrder } from "@/modules/account/order-pages";
import { customerMessage } from "@/modules/orders";
import { listReviewable } from "@/modules/reviews";
import { AccountHeader } from "@/components/account/account-header";
import { ReorderButton } from "@/components/account/reorder-button";
import { ReviewPrompts } from "@/components/account/review-prompts";
import { FulfilmentDetails, OrderPanel, OrderPayments } from "@/components/checkout/order-details";
import { StatusBadge } from "@/components/data/status-badge";
import { PillLink } from "@/components/noir/pill-button";
import { OrderHistory, OrderItems, OrderProgress, OrderTotals } from "@/components/orders/order-parts";
import { Alert } from "@/components/ui/alert";

type Props = { params: Promise<{ orderId: string }> };

export const metadata: Metadata = { title: "Order details" };

function sentence(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * One of the signed-in customer's orders (ARCHITECTURE §6.4): progress, items, totals, fulfilment,
 * payments, what is still due, "order again", and review prompts once it is completed. Read by
 * the session's account id, so anyone else's order is simply not found.
 */
export default async function AccountOrderPage({ params }: Props) {
  const { orderId } = await params;
  const user = await requireUser(`/account/orders/${orderId}`);
  const order = await loadCustomerOrder(user.id, orderId);
  if (!order) notFound();

  const reviewable = order.status === "COMPLETED" ? await listReviewable(user.id, order.id) : [];
  const closed = order.status === "CANCELLED" || order.status === "EXPIRED";
  const awaitingPayment = order.status === "PENDING_PAYMENT" && order.amountDueNow > 0;
  const balanceDue = !closed && order.status !== "PENDING_PAYMENT" && order.amountDueNow > 0;
  const reorderable = order.items.some((item) => item.productRef !== null);
  const fromQuotation = order.source === "QUOTATION";
  const inReview = order.payments.filter((payment) => payment.status === "NEEDS_REVIEW");
  const reviewNote = inReview.length ? (
    <p className="mt-2">
      {inReview.length === 1 ? "A payment you made is" : `${inReview.length} payments you made are`} being checked by our team. Please contact us before paying again so you are not charged twice.
    </p>
  ) : null;

  return (
    <div className="min-w-0">
      <AccountHeader
        back={{ href: "/account/orders", label: "All orders" }}
        tag={`Placed ${formatInstant(order.placedAt)}`}
        title={`Order ${order.orderNumber}`}
        lead={sentence(customerMessage(order.status, order.fulfilmentMethod))}
        actions={reorderable ? <ReorderButton orderId={order.id} /> : undefined}
      />

      <div className="flex min-w-0 flex-col gap-6">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge kind="order" status={order.status} />
          <StatusBadge kind="orderPayment" status={order.paymentStatus} />
          {fromQuotation ? <StatusBadge kind="quotation" status="CONVERTED" /> : null}
        </div>

        {awaitingPayment ? (
          <Alert
            tone="warning"
            title={`${formatMoney(order.amountDueNow)} to pay`}
            action={
              <PillLink href={order.payPath}>{order.depositRequired !== null ? "Pay the deposit" : "Pay for this order"}</PillLink>
            }
          >
            We start on your order once payment arrives.
            {order.expiresAt ? <> We hold it until {formatInstant(order.expiresAt)}.</> : null}
            {reviewNote}
          </Alert>
        ) : null}
        {balanceDue ? (
          <Alert
            tone="info"
            title={`Balance of ${formatMoney(order.amountDueNow)} to pay`}
            action={
              <PillLink href={order.payPath}>Pay the balance</PillLink>
            }
          >
            Your order is confirmed. Pay the rest whenever you are ready, and before it reaches you.
            {reviewNote}
          </Alert>
        ) : null}
        {order.status === "CANCELLED" && order.cancelReason ? (
          <Alert tone="neutral" title="Why it was cancelled">
            {order.cancelReason}
          </Alert>
        ) : null}

        <OrderPanel title="Progress">
          <OrderProgress order={order} />
          {!closed ? (
            <p className="mt-4 text-fg-80">
              {order.fulfilmentMethod === "DELIVERY" ? "Delivery" : "Pickup"}: <span className="font-medium text-fg">{order.scheduledLabel}</span>
            </p>
          ) : null}
        </OrderPanel>

        <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
          <div className="flex min-w-0 flex-col gap-6">
            <OrderPanel title="What you ordered">
              <OrderItems items={order.items} />
              <OrderTotals order={order} className="mt-5 border-t border-hair-10 pt-5" />
            </OrderPanel>

            {reviewable.length ? (
              <OrderPanel title="Review your order" id="reviews">
                <ReviewPrompts items={reviewable} />
              </OrderPanel>
            ) : null}

            <OrderPanel title="History">
              {order.events.length ? <OrderHistory events={order.events} /> : <p className="text-fg-60">Nothing has happened yet.</p>}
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
              <p className="text-fg-80">
                For anything about this order, quote <span className="break-anywhere text-fg">{order.orderNumber}</span> and we will help.
              </p>
              {fromQuotation ? <p className="mt-2 text-fg-80">This cake was made to a quotation. To order something like it again, send us a new custom request.</p> : null}
              <div className="mt-4 flex flex-col gap-2">
                <PillLink href="/contact" variant="outline" full="always">
                  Contact us
                </PillLink>
                {fromQuotation ? (
                  <PillLink href="/custom-order" variant="ghost" full="always">
                    New custom request
                  </PillLink>
                ) : null}
              </div>
            </OrderPanel>
          </div>
        </div>
      </div>
    </div>
  );
}
