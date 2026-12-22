import type { ReactNode } from "react";
import { formatInstant } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";
import type { OrderView, PaymentView, RefundView } from "@/modules/orders/types";
import { PANEL, PANEL_TITLE } from "@/components/checkout/styles";
import { DefinitionList, type DefinitionItem } from "@/components/data/definition-list";
import { StatusBadge } from "@/components/data/status-badge";

/**
 * Order display pieces for customers: fulfilment details and payments. Plain `OrderView` data,
 * already stripped of staff-only detail by the orders module.
 */

/** A raised panel with its own heading. `glow` adds the foot glow: for the order summary only. */
export function OrderPanel({ title, action, children, className, id, glow = false }: { title: string; action?: ReactNode; children: ReactNode; className?: string; id?: string; glow?: boolean }) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-title` : undefined} className={cn(PANEL, "scroll-mt-24", glow && "glow-foot", className)}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <h2 id={id ? `${id}-title` : undefined} className={PANEL_TITLE}>
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function phone(value: string | null): string | null {
  return value ? formatPhone(value) : null;
}

/** When and how the order reaches the customer. */
export function FulfilmentDetails({ order }: { order: Pick<OrderView, "fulfilmentMethod" | "scheduledLabel" | "delivery" | "customerName" | "customerPhone" | "customerEmail" | "notes"> }) {
  const delivery = order.delivery;
  const items: DefinitionItem[] = [
    { label: "Method", value: order.fulfilmentMethod === "DELIVERY" ? "Delivery" : "Pickup" },
    { label: order.fulfilmentMethod === "DELIVERY" ? "Delivery time" : "Pickup time", value: order.scheduledLabel },
  ];
  if (order.fulfilmentMethod === "DELIVERY" && delivery) {
    const address = [delivery.line1, delivery.line2, delivery.city, delivery.state].filter(Boolean).join(", ");
    items.push({ label: "Address", value: address || "Not given" });
    if (delivery.landmark) items.push({ label: "Landmark", value: delivery.landmark });
    if (delivery.zoneName) items.push({ label: "Area", value: delivery.zoneName });
    items.push({ label: "Recipient", value: [delivery.recipientName, phone(delivery.recipientPhone)].filter(Boolean).join(", ") || order.customerName });
    if (delivery.instructions) items.push({ label: "Instructions", value: delivery.instructions });
    if (delivery.riderName && (delivery.status === "DISPATCHED" || delivery.status === "COMPLETED")) {
      items.push({ label: "Rider", value: [delivery.riderName, phone(delivery.riderPhone)].filter(Boolean).join(", ") });
    }
  } else if (delivery) {
    items.push({ label: "Collect from", value: [delivery.pickupLocationName, delivery.pickupAddress].filter(Boolean).join(", ") || "Our kitchen" });
  }
  items.push({ label: "Contact", value: `${order.customerName}, ${formatPhone(order.customerPhone)}, ${order.customerEmail}` });
  if (order.notes) items.push({ label: "Your notes", value: order.notes });
  return <DefinitionList items={items} />;
}

function paymentMethod(payment: PaymentView): string {
  if (payment.provider === "MANUAL") return "Paid in person";
  if (payment.provider === "NONE") return "Nothing to pay";
  if (payment.cardBrand && payment.cardLast4) return `${payment.cardBrand.charAt(0).toUpperCase()}${payment.cardBrand.slice(1)} card ending ${payment.cardLast4}`;
  if (payment.channel === "bank_transfer" || payment.channel === "bank") return payment.bank ? `Bank transfer (${payment.bank})` : "Bank transfer";
  if (payment.channel === "ussd") return "USSD";
  if (payment.channel === "card") return "Card";
  return "Online payment";
}

const PURPOSE: Record<PaymentView["purpose"], string> = { FULL: "Payment", DEPOSIT: "Deposit", BALANCE: "Balance" };

/** Payments made on the order, with any refunds against them. */
export function OrderPayments({ payments, refunds }: { payments: PaymentView[]; refunds: RefundView[] }) {
  if (payments.length === 0) return <p className="text-[0.9375rem] text-fg-60">No payments yet.</p>;
  return (
    <ul className="divide-y divide-hair-10">
      {payments.map((payment) => {
        const against = refunds.filter((refund) => refund.paymentId === payment.id);
        return (
          <li key={payment.id} className="py-3 first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
              <div className="min-w-0">
                <p className="font-medium text-fg">
                  {PURPOSE[payment.purpose]} · <span className="price-figures">{formatMoney(payment.status === "SUCCEEDED" || payment.status === "NEEDS_REVIEW" ? payment.amountReceived || payment.amount : payment.amount)}</span>
                </p>
                <p className="text-sm text-fg-80">{paymentMethod(payment)}</p>
                <p className="text-sm text-fg-60">{formatInstant(payment.paidAt ?? payment.createdAt)}</p>
              </div>
              <StatusBadge kind="payment" status={payment.status} size="sm" />
            </div>
            {payment.status === "FAILED" && payment.failureReason ? <p className="mt-1 text-sm text-danger">{payment.failureReason}</p> : null}
            {payment.status === "NEEDS_REVIEW" ? <p className="mt-1 text-sm text-warning">We received this payment and our team is checking it. We will contact you if anything is needed.</p> : null}
            {against.length ? (
              <ul className="mt-2 space-y-1">
                {against.map((refund) => (
                  <li key={refund.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-hair-10 bg-noir-sunken px-3 py-2 text-sm">
                    <span className="text-fg-80">
                      Refund of <span className="price-figures text-fg">{formatMoney(refund.amount)}</span> · {formatInstant(refund.processedAt ?? refund.createdAt, "date")}
                    </span>
                    <StatusBadge kind="refund" status={refund.status} size="sm" />
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
