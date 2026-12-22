import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatInstant } from "@/lib/dates";
import { formatPhone } from "@/lib/phone";
import { requireUser } from "@/server/auth/session";
import { getCustomerInquiryDetail } from "@/modules/custom-orders";
import { EVENT_TYPE_LABELS } from "@/modules/custom-orders/types";
import { ACCOUNT_TEXT_LINK, AccountHeader } from "@/components/account/account-header";
import { OrderPanel } from "@/components/checkout/order-details";
import { BakeryContactLinks } from "@/components/custom-orders/contact-links";
import { CUSTOMER_STATUS_COPY, PREFERRED_CONTACT_LABELS } from "@/components/custom-orders/format";
import { InquiryBrief } from "@/components/custom-orders/inquiry-brief";
import { InquiryPhotos } from "@/components/custom-orders/inquiry-photos";
import { MessageThread } from "@/components/custom-orders/message-thread";
import { ReplyBox } from "@/components/custom-orders/reply-box";
import { RequestOrderPanel, RequestQuotePanel } from "@/components/custom-orders/request-progress";
import { DefinitionList } from "@/components/data/definition-list";
import { StatusBadge } from "@/components/data/status-badge";

export const metadata: Metadata = { title: "Custom order request" };

/**
 * One of the account's custom cake requests: the brief, private photos, the conversation with a
 * reply box, the current quotation and the order it became. Only the account that made the request
 * can open it here (no private-link token is accepted on this page).
 */
export default async function AccountCustomOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/account/custom-orders/${id}`);
  const detail = await getCustomerInquiryDetail(id, { userId: user.id, token: null });
  if (!detail) notFound();

  const { inquiry, images, quote, order, contact } = detail;
  // One gold button a screen: when there is a quotation to accept or money to pay, that is the page's main action and sending a message is the quiet one.
  const payDue = Boolean(order && order.amountDueNow > 0 && order.status !== "CANCELLED" && order.status !== "EXPIRED");
  const mainElsewhere = payDue || Boolean(quote?.isOpen);

  return (
    <div className="min-w-0">
      <AccountHeader
        back={{ href: "/account/custom-orders", label: "All custom orders" }}
        tag={`Request ${inquiry.reference}`}
        title={`${EVENT_TYPE_LABELS[inquiry.eventType]} cake request`}
        lead={inquiry.status === "quoted" && quote?.status === "DRAFT" ? "We are updating your quotation and will email you the new version soon." : CUSTOMER_STATUS_COPY[inquiry.status]}
      />

      <div className="flex min-w-0 flex-col gap-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <StatusBadge kind="inquiry" status={inquiry.status} />
          <span className="text-fg-60">Sent {formatInstant(inquiry.createdAt)}</span>
        </div>

        {order || quote ? (
          <div className="grid min-w-0 gap-6 xl:grid-cols-2">
            {order ? (
              <div className="flex min-w-0 flex-col gap-2">
                <RequestOrderPanel order={order} tone="noir" />
                <p className="px-1">
                  <Link href={`/account/orders/${order.id}`} className={`inline-flex min-h-11 items-center break-anywhere ${ACCOUNT_TEXT_LINK}`}>
                    Open order {order.orderNumber} in your account
                  </Link>
                </p>
              </div>
            ) : null}
            {quote ? <RequestQuotePanel quote={quote} tone="noir" /> : null}
          </div>
        ) : null}

        <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
          <OrderPanel title="Messages" id="messages">
            <MessageThread messages={inquiry.messages} viewer="customer" customerName={inquiry.contact.name} tone="noir" />
            <div aria-hidden="true" className="rule-fade-start my-7" />
            <ReplyBox inquiryId={inquiry.id} as="customer" pill={mainElsewhere ? "outline" : "gold"} />
          </OrderPanel>

          <div className="flex min-w-0 flex-col gap-6">
            <OrderPanel title="Your brief">
              <InquiryBrief inquiry={inquiry} tone="noir" />
            </OrderPanel>
            <OrderPanel title="Reference photos">
              <InquiryPhotos images={images} tone="noir" />
            </OrderPanel>
            <OrderPanel title="Your details">
              <DefinitionList
                items={[
                  { label: "Name", value: inquiry.contact.name },
                  { label: "Email", value: inquiry.contact.email },
                  { label: "Phone", value: formatPhone(inquiry.contact.phone) },
                  { label: "Contact by", value: PREFERRED_CONTACT_LABELS[inquiry.contact.preferredContact] },
                ]}
              />
            </OrderPanel>
            <OrderPanel title="Talk to us">
              <p className="mb-4 text-fg-80">
                Quote <span className="break-anywhere text-fg">{inquiry.reference}</span> and we will find your request straight away.
              </p>
              <BakeryContactLinks contact={contact} tone="noir" />
            </OrderPanel>
          </div>
        </div>
      </div>
    </div>
  );
}
