import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ArrowUpRight, Printer } from "lucide-react";
import { formatInstant, formatRelative } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { formatPhone, whatsappNumber } from "@/lib/phone";
import { absoluteUrl } from "@/lib/site";
import { pluralise } from "@/lib/utils";
import { can } from "@/server/auth/permissions";
import { getCurrentUserFresh, requireStaff } from "@/server/auth/session";
import { privateImageUrl } from "@/server/media";
import { FINAL_STATUSES, customerMessage, getCustomerOrderStats, getOrderForStaff, label, nextStaffStatuses, type OrderView } from "@/modules/orders";
import { getQuotationForOrder } from "@/modules/orders/staff-queries";
import { listTimeSlots } from "@/modules/scheduling";
import { CopyButton } from "@/components/data/copy-button";
import { DefinitionList, type DefinitionItem } from "@/components/data/definition-list";
import { PageHeader } from "@/components/data/page-header";
import { StatusBadge } from "@/components/data/status-badge";
import { OrderHistory, OrderItems, OrderProgress, OrderTotals } from "@/components/orders/order-parts";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Panel, PanelHeader } from "@/components/ui/card";
import { CancelOrderDialog } from "@/components/admin/orders/cancel-order-dialog";
import { FulfilmentDialog } from "@/components/admin/orders/fulfilment-dialog";
import { OrderNoteForm } from "@/components/admin/orders/order-note-form";
import { OrderPayments } from "@/components/admin/orders/order-payments";
import { OrderStatusActions } from "@/components/admin/orders/order-status-actions";
import { RecordPaymentDialog } from "@/components/admin/orders/record-payment-dialog";

type Params = Promise<{ id: string }>;

/** One read per request, shared by the metadata and the page. */
const loadOrder = cache((id: string) => getOrderForStaff(id));

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const user = await getCurrentUserFresh();
  if (!can(user, "order:read")) return { title: "Order" };
  const order = await loadOrder(id);
  return { title: order ? `Order ${order.orderNumber}` : "Order not found" };
}

function sentence(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Money received on successful payments and not yet returned or on its way back. */
function refundableAmount(order: OrderView): number {
  return order.payments
    .filter((payment) => payment.status === "SUCCEEDED")
    .reduce((total, payment) => {
      const inFlight = order.refunds.filter((refund) => refund.paymentId === payment.id && (refund.status === "REQUESTED" || refund.status === "PENDING")).reduce((sum, refund) => sum + refund.amount, 0);
      return total + Math.max(0, payment.amountReceived - payment.amountRefunded - inFlight);
    }, 0);
}

const SOURCE_LABELS: Record<OrderView["source"], string | null> = { STOREFRONT: null, QUOTATION: "From a quotation", ADMIN: "Entered by staff" };

export default async function AdminOrderPage({ params }: { params: Params }) {
  const { id } = await params;
  const user = await requireStaff("order:read", `/admin/orders/${encodeURIComponent(id)}`);
  const order = await loadOrder(id);
  if (!order) notFound();

  const canManage = can(user, "order:manage");
  const canUpdateStatus = can(user, "order:update_status");
  const canSeePayments = can(user, "payment:read");
  const canRecordPayment = can(user, "payment:record_manual");
  const canCustomers = can(user, "customer:read");
  const closed = FINAL_STATUSES.includes(order.status);

  const [quotation, slots, customerStats] = await Promise.all([
    order.source === "QUOTATION" ? getQuotationForOrder(order.id) : Promise.resolve(null),
    canManage && !closed ? listTimeSlots() : Promise.resolve([]),
    order.userId && canCustomers ? getCustomerOrderStats(order.userId) : Promise.resolve(null),
  ]);

  const next = canUpdateStatus
    ? nextStaffStatuses(order)
        .filter((status) => status !== "CANCELLED")
        .map((status) => ({ status, label: label(status), customerSees: sentence(customerMessage(status, order.fulfilmentMethod)) }))
    : [];
  const cancellable = canManage && !closed;
  const recordable = canRecordPayment && order.balanceDue > 0 && order.status !== "CANCELLED" && order.status !== "EXPIRED";

  // Time windows set up for this order's method, each offered once, earliest first.
  const windows = [...new Map(slots.filter((slot) => slot.method === order.fulfilmentMethod && slot.isActive).map((slot) => [`${slot.start}-${slot.end}`, { start: slot.start, end: slot.end }])).values()].sort((a, b) => a.start - b.start || a.end - b.end);

  // Customer reference photos are private: short-lived signed links (ARCHITECTURE §13.3).
  const references = order.items.flatMap((item) =>
    item.customisations.flatMap((row) =>
      row.assets.map((asset, index) => ({
        key: `${item.id}-${row.id}-${index}`,
        alt: `${row.groupLabel} for ${item.name}, photo ${index + 1}`,
        caption: `${item.name}: ${row.groupLabel}`,
        thumbUrl: privateImageUrl(asset, 320),
        fullUrl: privateImageUrl(asset, 1600),
      })),
    ),
  );

  const delivery = order.delivery;
  const fulfilmentItems: DefinitionItem[] = [
    { label: "Method", value: order.fulfilmentMethod === "DELIVERY" ? "Delivery" : "Pickup" },
    { label: "When", value: order.scheduledLabel },
  ];
  if (order.fulfilmentMethod === "DELIVERY") {
    const address = [delivery?.line1, delivery?.line2, delivery?.city, delivery?.state].filter(Boolean).join(", ");
    fulfilmentItems.push({ label: "Address", value: address || "Not given" });
    if (delivery?.landmark) fulfilmentItems.push({ label: "Landmark", value: delivery.landmark });
    if (delivery?.zoneName) fulfilmentItems.push({ label: "Zone", value: delivery.zoneName });
    if (delivery?.recipientName || delivery?.recipientPhone) {
      fulfilmentItems.push({
        label: "Recipient",
        value: (
          <>
            {delivery.recipientName ?? ""}
            {delivery.recipientPhone ? (
              <>
                {delivery.recipientName ? <br /> : null}
                <a href={`tel:${delivery.recipientPhone}`} className="underline decoration-line-strong underline-offset-4">
                  {formatPhone(delivery.recipientPhone)}
                </a>
              </>
            ) : null}
          </>
        ),
      });
    }
    if (delivery?.instructions) fulfilmentItems.push({ label: "Instructions", value: delivery.instructions });
    fulfilmentItems.push({
      label: "Rider",
      value: delivery?.riderName ? (
        <>
          {delivery.riderName}
          {delivery.riderPhone ? (
            <>
              <br />
              <a href={`tel:${delivery.riderPhone}`} className="underline decoration-line-strong underline-offset-4">
                {formatPhone(delivery.riderPhone)}
              </a>
            </>
          ) : null}
        </>
      ) : (
        <span className="text-muted">Not assigned</span>
      ),
    });
  } else {
    fulfilmentItems.push({ label: "Pickup at", value: delivery?.pickupLocationName ? `${delivery.pickupLocationName}${delivery.pickupAddress ? `, ${delivery.pickupAddress}` : ""}` : "Not set" });
  }
  // Cancelling marks the delivery record FAILED; on a cancelled or expired order that badge ("Delivery failed") would mislead.
  if (delivery && order.status !== "CANCELLED" && order.status !== "EXPIRED") fulfilmentItems.push({ label: "Progress", value: <StatusBadge kind="delivery" status={delivery.status} size="sm" /> });
  if (delivery?.dispatchedAt) fulfilmentItems.push({ label: "Dispatched", value: formatInstant(delivery.dispatchedAt) });
  if (delivery?.completedAt) fulfilmentItems.push({ label: order.fulfilmentMethod === "DELIVERY" ? "Delivered" : "Collected", value: formatInstant(delivery.completedAt) });
  if (delivery?.note) fulfilmentItems.push({ label: "Internal note", value: delivery.note });

  const fulfilmentValues = {
    orderId: order.id,
    expectedVersion: order.version,
    scheduledDate: order.scheduledDate,
    slotStart: order.slotStart,
    slotEnd: order.slotEnd,
    recipientName: delivery?.recipientName ?? "",
    recipientPhone: delivery?.recipientPhone ? formatPhone(delivery.recipientPhone) : "",
    line1: delivery?.line1 ?? "",
    line2: delivery?.line2 ?? "",
    city: delivery?.city ?? "",
    state: delivery?.state ?? "",
    landmark: delivery?.landmark ?? "",
    instructions: delivery?.instructions ?? "",
    riderName: delivery?.riderName ?? "",
    riderPhone: delivery?.riderPhone ? formatPhone(delivery.riderPhone) : "",
    note: delivery?.note ?? "",
  };

  const itemCount = order.items.reduce((total, item) => total + item.quantity, 0);
  const sourceLabel = SOURCE_LABELS[order.source];
  const paymentLink = order.status === "PENDING_PAYMENT" && order.amountDueNow > 0 ? absoluteUrl(order.payPath) : null;
  const linkClasses = "inline-flex min-h-11 items-center gap-1 text-sm font-medium text-espresso underline decoration-line-strong underline-offset-4 hover:decoration-espresso";

  return (
    <div className="min-w-0">
      <PageHeader
        eyebrow="Order"
        title={order.orderNumber}
        description={`Placed ${formatInstant(order.placedAt)} (${formatRelative(order.placedAt)}).`}
        backHref="/admin/orders"
        backLabel="All orders"
        actions={
          <Link href={`/admin/orders/${order.id}/receipt`} className={buttonVariants({ variant: "secondary" })}>
            <Printer aria-hidden="true" />
            Receipt
          </Link>
        }
      />

      <div className="-mt-2 mb-6 flex min-w-0 flex-wrap gap-2 sm:mb-8">
        <StatusBadge kind="order" status={order.status} />
        <StatusBadge kind="orderPayment" status={order.paymentStatus} />
        <Badge tone="neutral">{order.fulfilmentMethod === "DELIVERY" ? "Delivery" : "Pickup"}</Badge>
        {sourceLabel ? <Badge tone="champagne">{sourceLabel}</Badge> : null}
      </div>

      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_23rem]">
        {/* ── Main column ── */}
        <div className="grid min-w-0 content-start gap-6">
          <Panel>
            <PanelHeader title="Progress" description={order.statusLabel} />
            <OrderProgress order={order} />

            <div className="mt-5 grid min-w-0 gap-4">
              {order.status === "CANCELLED" ? (
                <p className="text-sm text-cocoa">
                  Cancelled {order.cancelledAt ? formatInstant(order.cancelledAt) : ""}
                  {order.cancelReason ? <span className="break-anywhere">: {order.cancelReason}</span> : null}
                </p>
              ) : null}
              {order.status === "PENDING_PAYMENT" ? (
                <Alert tone="warning" title="Waiting for payment">
                  The order is confirmed automatically once {order.depositRequired !== null ? `the deposit of ${formatMoney(order.amountDueNow)}` : formatMoney(order.amountDueNow)} is paid
                  {order.expiresAt ? `. It expires ${formatInstant(order.expiresAt)} if nothing arrives` : ""}.
                  {canRecordPayment ? " If the customer paid you directly, record the payment below." : ""}
                </Alert>
              ) : null}
              {order.balanceDue > 0 && !closed && order.status !== "PENDING_PAYMENT" ? (
                <Alert tone="warning" title={`${formatMoney(order.balanceDue)} still to pay`}>
                  The order cannot leave the kitchen until the balance is paid, unless a manager releases it with a reason.
                </Alert>
              ) : null}

              {next.length > 0 || cancellable ? (
                <div className="flex min-w-0 flex-col gap-2 2xs:flex-row 2xs:flex-wrap">
                  <OrderStatusActions orderId={order.id} orderNumber={order.orderNumber} version={order.version} next={next} canOverrideBalance={canManage} balanceDue={order.balanceDue} />
                  {cancellable ? (
                    <div className="min-w-0 2xs:ml-auto">
                      <CancelOrderDialog orderId={order.id} orderNumber={order.orderNumber} version={order.version} refundable={refundableAmount(order)} wasConfirmed={order.status !== "PENDING_PAYMENT"} canRefund={can(user, "refund:create")} />
                    </div>
                  ) : null}
                </div>
              ) : closed ? (
                <p className="text-sm text-muted">This order is closed. Nothing more can be changed.</p>
              ) : order.status === "PENDING_PAYMENT" ? null : (
                <p className="text-sm text-muted">A manager can cancel this order or change its details.</p>
              )}
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Items" description={pluralise(itemCount, "item")} />
            <OrderItems items={order.items} />

            {references.length ? (
              <div className="mt-5 border-t border-line pt-4">
                <h3 className="font-semibold text-espresso">Reference photos from the customer</h3>
                <p className="mt-0.5 text-sm text-muted">Private. The links stop working after 15 minutes; reload the page for fresh ones.</p>
                <ul className="mt-3 grid min-w-0 grid-cols-2 gap-3 xs:grid-cols-3 md:grid-cols-4">
                  {references.map((reference) => (
                    <li key={reference.key} className="min-w-0">
                      <a href={reference.fullUrl} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-control border border-line bg-blush">
                        {/* A plain img: the signed private URL cannot go through MediaImg, which serves public images only. */}
                        <img src={reference.thumbUrl} alt={reference.alt} loading="lazy" className="aspect-square w-full object-cover" />
                      </a>
                      <p className="mt-1 line-clamp-2 text-xs text-muted">{reference.caption}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {order.notes ? (
              <div className="mt-5 rounded-control bg-blush-soft px-4 py-3">
                <h3 className="text-sm font-semibold text-espresso">Note from the customer</h3>
                <p className="mt-1 text-sm whitespace-pre-line break-anywhere text-cocoa">{order.notes}</p>
              </div>
            ) : null}

            <div className="mt-5 border-t border-line pt-4">
              <OrderTotals order={order} />
            </div>
          </Panel>

          {canSeePayments || recordable ? (
            <Panel>
              <PanelHeader
                title="Payments"
                description={order.balanceDue > 0 ? `${formatMoney(order.balanceDue)} outstanding` : order.amountPaid > 0 ? "Nothing outstanding" : undefined}
                action={recordable ? <RecordPaymentDialog orderId={order.id} orderNumber={order.orderNumber} balanceDue={order.balanceDue} amountDueNow={order.amountDueNow} awaitingPayment={order.status === "PENDING_PAYMENT"} /> : null}
              />
              {canSeePayments ? <OrderPayments payments={order.payments} refunds={order.refunds} linkToPayments={canSeePayments} /> : <p className="text-sm text-muted">Payment details are shown to managers.</p>}
            </Panel>
          ) : null}

          <Panel>
            <PanelHeader title="History" description="Newest first. Internal entries are not shown to the customer." />
            {canManage && order.status !== "EXPIRED" ? (
              <div className="mb-6 border-b border-line pb-6">
                <OrderNoteForm orderId={order.id} />
              </div>
            ) : null}
            <OrderHistory events={order.events} showActors />
          </Panel>
        </div>

        {/* ── Side column ── */}
        <div className="grid min-w-0 content-start gap-6">
          <Panel>
            <PanelHeader title="Customer" />
            <div className="grid min-w-0 gap-1 text-sm">
              <p className="font-semibold break-anywhere text-espresso">{order.customerName}</p>
              <a href={`mailto:${order.customerEmail}`} className="w-fit max-w-full break-anywhere text-espresso underline decoration-line-strong underline-offset-4 hover:decoration-espresso">
                {order.customerEmail}
              </a>
              {order.customerPhone ? (
                <p className="flex min-w-0 flex-wrap gap-x-3">
                  <a href={`tel:${order.customerPhone}`} className="text-espresso underline decoration-line-strong underline-offset-4 hover:decoration-espresso">
                    {formatPhone(order.customerPhone)}
                  </a>
                  <a href={`https://wa.me/${whatsappNumber(order.customerPhone)}`} target="_blank" rel="noreferrer" className="text-cocoa underline decoration-line-strong underline-offset-4 hover:text-espresso">
                    WhatsApp
                  </a>
                </p>
              ) : null}
            </div>
            <div className="mt-3 border-t border-line pt-3 text-sm">
              {order.userId ? (
                <>
                  {customerStats ? (
                    <p className="text-cocoa">
                      {pluralise(customerStats.orderCount, "paid order")}, {formatMoney(customerStats.lifetimeSpend)} spent in total.
                    </p>
                  ) : (
                    <p className="text-cocoa">Ordered with an account.</p>
                  )}
                  {canCustomers ? (
                    <Link href={`/admin/customers/${order.userId}`} className={linkClasses}>
                      Open customer
                      <ArrowUpRight aria-hidden="true" className="size-4" />
                    </Link>
                  ) : null}
                </>
              ) : (
                <p className="text-cocoa">Guest checkout: no account.</p>
              )}
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              title={order.fulfilmentMethod === "DELIVERY" ? "Delivery" : "Pickup"}
              action={canManage && !closed ? <FulfilmentDialog orderNumber={order.orderNumber} method={order.fulfilmentMethod} values={fulfilmentValues} windows={windows} /> : null}
            />
            <DefinitionList items={fulfilmentItems} />
          </Panel>

          <Panel>
            <PanelHeader title="Links" description="Private to this customer. Share only with them." />
            <div className="grid min-w-0 gap-4 text-sm">
              <div className="min-w-0">
                <p className="font-medium text-espresso">Order tracking</p>
                <p className="mt-0.5 text-muted">Opens the order without signing in.</p>
                <CopyButton value={absoluteUrl(order.trackPath)} label="Copy tracking link" size="sm" className="mt-2 min-h-11" />
              </div>
              {paymentLink ? (
                <div className="min-w-0">
                  <p className="font-medium text-espresso">Payment</p>
                  <p className="mt-0.5 text-muted">Lets the customer pay {formatMoney(order.amountDueNow)} online.</p>
                  <CopyButton value={paymentLink} label="Copy payment link" size="sm" className="mt-2 min-h-11" />
                </div>
              ) : null}
              {quotation ? (
                <div className="min-w-0">
                  <p className="font-medium text-espresso">Quotation {quotation.quoteNumber}</p>
                  <Link href={`/admin/custom-orders/${quotation.inquiryRef}`} className={linkClasses}>
                    Open the custom request
                    <ArrowUpRight aria-hidden="true" className="size-4" />
                  </Link>
                </div>
              ) : null}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
