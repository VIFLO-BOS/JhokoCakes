import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatInstant } from "@/lib/dates";
import { formatPhone } from "@/lib/phone";
import { requireUser } from "@/server/auth/session";
import { getCustomerInquiryDetail } from "@/modules/custom-orders";
import { EVENT_TYPE_LABELS } from "@/modules/custom-orders/types";
import { OrderPanel } from "@/components/checkout/order-details";
import { BakeryContactLinks } from "@/components/custom-orders/contact-links";
import { CUSTOMER_STATUS_COPY, PREFERRED_CONTACT_LABELS } from "@/components/custom-orders/format";
import { InquiryBrief } from "@/components/custom-orders/inquiry-brief";
import { InquiryPhotos } from "@/components/custom-orders/inquiry-photos";
import { MessageThread } from "@/components/custom-orders/message-thread";
import { ReplyBox } from "@/components/custom-orders/reply-box";
import { RequestOrderPanel, RequestQuotePanel } from "@/components/custom-orders/request-progress";
import { DefinitionList } from "@/components/data/definition-list";
import { PageHeader } from "@/components/data/page-header";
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

  return (
    <div className="min-w-0">
      <PageHeader
        backHref="/account/custom-orders"
        backLabel="All custom orders"
        eyebrow={`Request ${inquiry.reference}`}
        title={`${EVENT_TYPE_LABELS[inquiry.eventType]} cake request`}
        description={inquiry.status === "quoted" && quote?.status === "DRAFT" ? "We are updating your quotation and will email you the new version soon." : CUSTOMER_STATUS_COPY[inquiry.status]}
      />

      <div className="flex min-w-0 flex-col gap-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <StatusBadge kind="inquiry" status={inquiry.status} />
          <span className="text-sm text-muted">Sent {formatInstant(inquiry.createdAt)}</span>
        </div>

        {order || quote ? (
          <div className="grid min-w-0 gap-6 xl:grid-cols-2">
            {order ? (
              <div className="flex min-w-0 flex-col gap-2">
                <RequestOrderPanel order={order} />
                <p className="px-1 text-sm text-cocoa">
                  <Link href={`/account/orders/${order.id}`} className="inline-flex min-h-11 items-center font-medium text-espresso underline underline-offset-4">
                    Open order {order.orderNumber} in your account
                  </Link>
                </p>
              </div>
            ) : null}
            {quote ? <RequestQuotePanel quote={quote} /> : null}
          </div>
        ) : null}

        <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
          <OrderPanel title="Messages" id="messages">
            <MessageThread messages={inquiry.messages} viewer="customer" customerName={inquiry.contact.name} />
            <div className="mt-6 border-t border-line pt-6">
              <ReplyBox inquiryId={inquiry.id} as="customer" />
            </div>
          </OrderPanel>

          <div className="flex min-w-0 flex-col gap-6">
            <OrderPanel title="Your brief">
              <InquiryBrief inquiry={inquiry} />
            </OrderPanel>
            <OrderPanel title="Inspiration photos">
              <InquiryPhotos images={images} />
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
              <p className="mb-4 text-sm text-cocoa">Quote {inquiry.reference} and we will find your request straight away.</p>
              <BakeryContactLinks contact={contact} />
            </OrderPanel>
          </div>
        </div>
      </div>
    </div>
  );
}
