import type { ReactNode } from "react";
import { formatInstant } from "@/lib/dates";
import { formatPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";
import type { OrderView, PaymentView } from "@/modules/orders/types";
import type { BusinessSettings } from "@/modules/settings/types";
import { MANUAL_METHOD_LABELS } from "@/components/admin/payments/schemas";
import { Money } from "@/components/data/money";
import { OrderItems, OrderTotals } from "@/components/orders/order-parts";

/** The element the print styles keep; everything else on the page is hidden when printing. */
export const RECEIPT_ID = "order-receipt";

/**
 * Print rules for the receipt page. The dashboard frame is not ours to change, so instead of
 * marking it, everything that neither is nor contains the receipt is hidden, and the receipt's
 * ancestors lose their padding and offsets so it fills the sheet.
 */
export const RECEIPT_PRINT_CSS = `
@media print {
  @page { margin: 14mm; }
  body *:not(:has(#${RECEIPT_ID})):not(#${RECEIPT_ID}):not(#${RECEIPT_ID} *) { display: none !important; }
  body *:has(#${RECEIPT_ID}) { margin: 0 !important; padding: 0 !important; max-width: none !important; min-height: 0 !important; border: 0 !important; background: #fff !important; box-shadow: none !important; position: static !important; }
  #${RECEIPT_ID} { margin: 0 !important; padding: 0 !important; max-width: none !important; border: 0 !important; box-shadow: none !important; }
  #${RECEIPT_ID} a { text-decoration: none; }
}
`;

function paymentMethod(payment: PaymentView): string {
  if (payment.provider === "MANUAL") return payment.channel ? (MANUAL_METHOD_LABELS[payment.channel as keyof typeof MANUAL_METHOD_LABELS] ?? "Paid in person") : "Paid in person";
  if (payment.provider === "PAYSTACK") {
    if (payment.cardBrand && payment.cardLast4) return `Card (${payment.cardBrand} ending ${payment.cardLast4})`;
    return payment.channel ? `Online (${payment.channel.replace(/_/g, " ")})` : "Online";
  }
  return "No payment needed";
}

function Block({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn("min-w-0", className)}>
      <h2 className="text-eyebrow text-muted">{title}</h2>
      <div className="mt-2 text-sm break-anywhere text-espresso">{children}</div>
    </section>
  );
}

/** A printable receipt for one order. Every figure is the order's stored snapshot; nothing is recalculated. */
export function Receipt({ order, business, printedAt }: { order: OrderView; business: BusinessSettings; printedAt: Date }) {
  const businessAddress = [business.addressLine, business.city, business.state, business.country].filter(Boolean).join(", ");
  const paid = order.payments.filter((payment) => payment.status === "SUCCEEDED" && payment.amountReceived > 0);
  const refunds = order.refunds.filter((refund) => refund.status === "PROCESSED");
  const delivery = order.delivery;
  const isReceipt = order.amountPaid > 0 || order.paymentStatus === "PAID";
  const address = [delivery?.line1, delivery?.line2, delivery?.city, delivery?.state].filter(Boolean).join(", ");

  return (
    <article id={RECEIPT_ID} className="mx-auto w-full max-w-3xl min-w-0 rounded-panel border border-line bg-white p-4 2xs:p-6 sm:p-10">
      <header className="flex min-w-0 flex-col gap-6 border-b border-line pb-6 sm:flex-row sm:justify-between">
        <div className="min-w-0">
          <p className="text-h3 break-anywhere">{business.name}</p>
          {businessAddress ? <p className="mt-2 text-sm break-anywhere text-cocoa">{businessAddress}</p> : null}
          <p className="mt-1 text-sm break-anywhere text-cocoa">
            {[business.phone ? formatPhone(business.phone) : null, business.email || null].filter(Boolean).join(" · ")}
          </p>
        </div>
        <div className="min-w-0 sm:text-right">
          <h1 className="text-h2">{isReceipt ? "Receipt" : "Order summary"}</h1>
          <p className="mt-1 font-semibold break-anywhere text-espresso">Order {order.orderNumber}</p>
          <p className="text-sm text-cocoa">Placed {formatInstant(order.placedAt)}</p>
          <p className="text-sm text-muted">Printed {formatInstant(printedAt)}</p>
        </div>
      </header>

      <div className="grid min-w-0 gap-6 border-b border-line py-6 xs:grid-cols-2">
        <Block title="Customer">
          <p className="font-medium">{order.customerName}</p>
          <p>{order.customerEmail}</p>
          {order.customerPhone ? <p>{formatPhone(order.customerPhone)}</p> : null}
        </Block>
        <Block title={order.fulfilmentMethod === "DELIVERY" ? "Delivery" : "Pickup"}>
          <p>{order.scheduledLabel}</p>
          {order.fulfilmentMethod === "DELIVERY" ? (
            <>
              {delivery?.recipientName && delivery.recipientName !== order.customerName ? <p>For {delivery.recipientName}</p> : null}
              {address ? <p>{address}</p> : null}
            </>
          ) : delivery?.pickupLocationName ? (
            <p>
              {delivery.pickupLocationName}
              {delivery.pickupAddress ? `, ${delivery.pickupAddress}` : ""}
            </p>
          ) : null}
        </Block>
      </div>

      <section className="min-w-0 border-b border-line py-6" aria-labelledby="receipt-items">
        <h2 id="receipt-items" className="text-eyebrow mb-4 text-muted">
          Items
        </h2>
        <OrderItems items={order.items} showImages={false} />
      </section>

      <div className="grid min-w-0 gap-6 py-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,18rem)]">
        <Block title="Payments" className="sm:order-1">
          {paid.length === 0 ? (
            <p className="text-cocoa">No payment received yet.</p>
          ) : (
            <ul className="grid gap-2">
              {paid.map((payment) => (
                <li key={payment.id} className="min-w-0">
                  <p className="flex flex-wrap justify-between gap-x-3">
                    <span>
                      {payment.paidAt ? formatInstant(payment.paidAt, "date") : ""} · {paymentMethod(payment)}
                    </span>
                    <Money amount={payment.amountReceived} className="font-medium" />
                  </p>
                  <p className="text-xs break-anywhere text-muted">Ref. {payment.reference}</p>
                </li>
              ))}
              {refunds.map((refund) => (
                <li key={refund.id} className="min-w-0">
                  <p className="flex flex-wrap justify-between gap-x-3">
                    <span>{refund.processedAt ? formatInstant(refund.processedAt, "date") : ""} · Refund</span>
                    <span className="font-medium">
                      −<Money amount={refund.amount} />
                    </span>
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Block>
        <div className="min-w-0 sm:order-2">
          <OrderTotals order={order} />
        </div>
      </div>

      <footer className="border-t border-line pt-6 text-center text-sm text-cocoa">
        <p>Thank you for ordering from {business.name}.</p>
        {order.status === "CANCELLED" ? <p className="mt-1 font-medium text-danger">This order was cancelled.</p> : null}
      </footer>
    </article>
  );
}
