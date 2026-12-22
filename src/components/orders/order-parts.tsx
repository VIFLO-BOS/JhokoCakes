import { Check, Circle, CircleDot, X } from "lucide-react";
import { formatInstant } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { label, timelineSteps, type OrderStatusValue } from "@/modules/orders/state";
import type { OrderEventView, OrderItemView, OrderView } from "@/modules/orders/types";
import { MediaImg } from "@/components/brand/media-image";

/**
 * Order display pieces shared by the confirmation page, order tracking, the customer's order
 * page, the admin order page and the printable receipt. All take plain OrderView data.
 *
 * The admin dashboard is light and the customer pages are dark, so the colours here are the
 * names that the noir scope remaps (espresso, cocoa, muted, line, the status colours). Where the
 * dark pages need a different shape or size, the class is scoped with `in-data-[theme=noir]:`.
 */

// ─────────────────────────────── Items ───────────────────────────────

export function OrderItems({ items, showImages = true, className }: { items: OrderItemView[]; showImages?: boolean; className?: string }) {
  return (
    <ul className={cn("divide-y divide-line", className)}>
      {items.map((item) => (
        <li key={item.id} className="flex gap-3 py-4 first:pt-0 last:pb-0">
          {showImages ? (
            <div className="relative size-16 shrink-0 overflow-hidden rounded-control bg-blush in-data-[theme=noir]:rounded-lg in-data-[theme=noir]:border in-data-[theme=noir]:border-line in-data-[theme=noir]:bg-noir-sunken">{item.image ? <MediaImg image={{ ...item.image, alt: "" }} sizes="64px" fill alt="" /> : null}</div>
          ) : null}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-0.5">
              <p className="min-w-0 font-semibold leading-snug break-anywhere text-espresso">
                {item.name} <span className="font-normal text-muted">× {item.quantity}</span>
              </p>
              <p className="price-figures shrink-0 text-espresso">{formatMoney(item.lineTotal)}</p>
            </div>
            {item.variantLabel ? <p className="text-sm text-cocoa">{item.variantLabel}</p> : null}
            {item.customisations.length ? (
              <dl className="mt-1.5 space-y-0.5 text-sm">
                {item.customisations.map((row) => (
                  <div key={row.id} className="flex flex-wrap gap-x-1.5">
                    <dt className="text-muted">{row.groupLabel}:</dt>
                    <dd className="break-anywhere min-w-0 text-cocoa">
                      {row.value}
                      {row.priceDelta > 0 ? <span className="text-muted"> (+{formatMoney(row.priceDelta)})</span> : null}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : null}
            {item.note ? <p className="mt-1.5 text-sm italic text-cocoa">“{item.note}”</p> : null}
            {item.quantity > 1 ? <p className="mt-1 text-xs text-muted in-data-[theme=noir]:text-sm">{formatMoney(item.unitPrice)} each</p> : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

// ─────────────────────────────── Totals ───────────────────────────────

type TotalsOrder = Pick<OrderView, "subtotal" | "discountTotal" | "deliveryFee" | "taxTotal" | "taxIncluded" | "taxLabel" | "total" | "amountPaid" | "amountRefunded" | "balanceDue" | "couponCode" | "fulfilmentMethod" | "depositRequired" | "status">;

function Row({ label: text, value, strong, tone }: { label: string; value: string; strong?: boolean; tone?: "success" | "danger" }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4", strong ? "text-base" : "text-[0.9375rem]")}>
      <dt className={strong ? "font-semibold text-espresso" : "text-cocoa"}>{text}</dt>
      <dd className={cn("price-figures whitespace-nowrap", strong ? "text-lg text-espresso" : "font-medium text-espresso", tone === "success" && "text-success", tone === "danger" && "text-danger")}>{value}</dd>
    </div>
  );
}

/** Subtotal, discount, delivery, tax, total, and what has been paid. Every figure comes from the stored order. */
export function OrderTotals({ order, className }: { order: TotalsOrder; className?: string }) {
  const netPaid = order.amountPaid - order.amountRefunded;
  return (
    <dl className={cn("space-y-2", className)}>
      <Row label="Subtotal" value={formatMoney(order.subtotal)} />
      {order.discountTotal > 0 ? <Row label={`Discount${order.couponCode ? ` (${order.couponCode})` : ""}`} value={`−${formatMoney(order.discountTotal)}`} tone="success" /> : null}
      <Row label={order.fulfilmentMethod === "DELIVERY" ? "Delivery" : "Pickup"} value={order.deliveryFee > 0 ? formatMoney(order.deliveryFee) : "Free"} />
      {order.taxTotal > 0 ? <Row label={order.taxLabel ?? "Tax"} value={formatMoney(order.taxTotal)} /> : null}
      <div className="border-t border-line pt-2.5">
        <Row label="Total" value={formatMoney(order.total)} strong />
      </div>
      {order.taxIncluded > 0 ? <p className="text-xs text-muted in-data-[theme=noir]:text-sm">{order.taxLabel ?? "Includes tax"}: {formatMoney(order.taxIncluded)}</p> : null}
      {order.amountPaid > 0 ? (
        <div className="space-y-2 border-t border-line pt-2.5">
          <Row label="Paid" value={formatMoney(order.amountPaid)} />
          {order.amountRefunded > 0 ? <Row label="Refunded" value={`−${formatMoney(order.amountRefunded)}`} /> : null}
          {order.balanceDue > 0 ? <Row label="Balance due" value={formatMoney(order.balanceDue)} strong tone="danger" /> : netPaid >= order.total && order.total > 0 ? <p className="text-sm font-medium text-success">Paid in full</p> : null}
        </div>
      ) : order.depositRequired !== null && order.status === "PENDING_PAYMENT" ? (
        <div className="border-t border-line pt-2.5">
          <Row label="Deposit to confirm" value={formatMoney(order.depositRequired)} strong />
        </div>
      ) : null}
    </dl>
  );
}

// ─────────────────────────────── Progress ───────────────────────────────

/** The four steps of an order's journey, with the current one marked. Cancelled and expired orders show a notice instead. */
export function OrderProgress({ order, className }: { order: Pick<OrderView, "status" | "fulfilmentMethod">; className?: string }) {
  if (order.status === "CANCELLED" || order.status === "EXPIRED") {
    return (
      <p className={cn("flex items-center gap-2.5 rounded-control bg-danger-soft px-4 py-3 text-[0.9375rem] font-medium text-danger", className)}>
        <X className="size-4 shrink-0" aria-hidden />
        {order.status === "CANCELLED" ? "This order was cancelled." : "This order was not completed because payment did not arrive in time."}
      </p>
    );
  }
  const steps = timelineSteps(order.fulfilmentMethod);
  const currentIndex = steps.indexOf(order.status as OrderStatusValue);
  return (
    <ol className={cn("grid gap-3 sm:grid-cols-4 sm:gap-2", className)}>
      {steps.map((step, index) => {
        const done = currentIndex > index || order.status === "COMPLETED";
        const current = currentIndex === index && order.status !== "COMPLETED";
        return (
          <li key={step} aria-current={current ? "step" : undefined} className="flex items-center gap-3 sm:flex-col sm:items-start sm:gap-2">
            <span className="flex items-center gap-2 sm:w-full">
              <span className={cn("grid size-8 shrink-0 place-items-center rounded-full border", done ? "border-success bg-success text-white" : current ? "border-espresso bg-espresso text-ivory" : "border-line-strong bg-white text-muted")}>
                {done ? <Check className="size-4" aria-hidden /> : current ? <CircleDot className="size-4" aria-hidden /> : <Circle className="size-3" aria-hidden />}
              </span>
              {index < steps.length - 1 ? <span aria-hidden className={cn("hidden h-px flex-1 sm:block", done ? "bg-success" : "bg-line-strong")} /> : null}
            </span>
            <span className={cn("text-[0.9375rem]", done || current ? "font-semibold text-espresso" : "text-muted")}>
              {label(step)}
              <span className="sr-only">{done ? " (done)" : current ? " (current)" : " (not yet)"}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

// ─────────────────────────────── History ───────────────────────────────

function eventText(event: OrderEventView): string {
  if (event.kind === "STATUS_CHANGE" && event.toStatus) return event.fromStatus ? `Status changed to ${label(event.toStatus).toLowerCase()}` : "Order placed";
  return event.note ?? "Updated";
}

/** Everything that has happened to an order, newest first. */
export function OrderHistory({ events, showActors = false, className }: { events: OrderEventView[]; showActors?: boolean; className?: string }) {
  const ordered = [...events].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return (
    <ol className={cn("space-y-4", className)}>
      {ordered.map((event) => (
        <li key={event.id} className="relative pl-6">
          <span aria-hidden className={cn("absolute left-0 top-1.5 size-2.5 rounded-full", event.kind === "STATUS_CHANGE" ? "bg-espresso" : event.kind === "PAYMENT" || event.kind === "REFUND" ? "bg-champagne-ink" : "bg-line-strong")} />
          <p className="text-[0.9375rem] font-medium text-espresso">{eventText(event)}</p>
          {event.kind === "STATUS_CHANGE" && event.note && event.fromStatus ? <p className="break-anywhere text-sm text-cocoa">{event.note}</p> : null}
          <p className="text-xs text-muted in-data-[theme=noir]:text-sm">
            {formatInstant(event.createdAt)}
            {showActors && event.actorName ? ` · ${event.actorName}` : ""}
            {showActors && !event.visibleToCustomer ? " · internal" : ""}
          </p>
        </li>
      ))}
    </ol>
  );
}
