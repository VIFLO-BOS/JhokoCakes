import type { Metadata } from "next";
import Link from "next/link";
import { SearchX } from "lucide-react";
import { formatInstant } from "@/lib/dates";
import { formatPhone } from "@/lib/phone";
import { getCurrentUser } from "@/server/auth/session";
import { readParam, type SearchParams } from "@/modules/analytics/params";
import { getCustomerInquiryDetail } from "@/modules/custom-orders";
import { ArrowLink } from "@/components/brand/arrow-button";
import { OrderPanel } from "@/components/checkout/order-details";
import { StatusPage } from "@/components/checkout/status-hero";
import { BakeryContactLinks } from "@/components/custom-orders/contact-links";
import { CUSTOMER_STATUS_COPY, PREFERRED_CONTACT_LABELS } from "@/components/custom-orders/format";
import { InquiryBrief } from "@/components/custom-orders/inquiry-brief";
import { InquiryPhotos } from "@/components/custom-orders/inquiry-photos";
import { MessageThread } from "@/components/custom-orders/message-thread";
import { ReplyBox } from "@/components/custom-orders/reply-box";
import { RequestOrderPanel, RequestQuotePanel } from "@/components/custom-orders/request-progress";
import { DefinitionList } from "@/components/data/definition-list";
import { StatusBadge } from "@/components/data/status-badge";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Your custom cake request", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * A customer's custom order request, opened by the private link in their emails or by the account
 * that made it (ARCHITECTURE §11.1 step 2): the brief, their photos, the conversation with the
 * bakery, and the quotation and order once they exist.
 */
export default async function CustomRequestPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const token = readParam(query, "t") || null;
  const user = await getCurrentUser();
  const detail = await getCustomerInquiryDetail(id, { userId: user?.id ?? null, token });

  if (!detail) {
    return (
      <StatusPage
        tone="neutral"
        icon={<SearchX />}
        title="We could not open this request"
        actions={
          <>
            {user ? (
              <ArrowLink href="/account/custom-orders" size="lg">
                Your custom orders
              </ArrowLink>
            ) : (
              <ArrowLink href={`/login?next=${encodeURIComponent(`/custom-order/request/${id}${token ? `?t=${token}` : ""}`)}`} size="lg">
                Sign in
              </ArrowLink>
            )}
            <Button asChild variant="secondary" size="lg">
              <Link href="/contact">Contact us</Link>
            </Button>
          </>
        }
      >
        <p>The link may be incomplete or out of date. Open it again from the email we sent you, or sign in to the account you used for the request.</p>
      </StatusPage>
    );
  }

  const { inquiry, images, quote, order, contact } = detail;
  const owns = Boolean(user && inquiry.userId === user.id);

  return (
    <div className="container-page py-8 sm:py-12">
      <header className="flex min-w-0 flex-col gap-3">
        <p className="text-eyebrow break-anywhere text-champagne-ink">Request {inquiry.reference}</p>
        <h1 className="text-h1">Your custom cake request</h1>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <StatusBadge kind="inquiry" status={inquiry.status} />
          <span className="text-sm text-muted">Sent {formatInstant(inquiry.createdAt)}</span>
        </div>
        <p className="text-body-lg max-w-[60ch] text-cocoa">
          {inquiry.status === "quoted" && quote?.status === "DRAFT" ? "We are updating your quotation and will email you the new version soon." : CUSTOMER_STATUS_COPY[inquiry.status]}
        </p>
        {owns ? (
          <p className="text-sm">
            <Link href="/account/custom-orders" className="font-medium text-espresso underline underline-offset-4">
              All your custom orders
            </Link>
          </p>
        ) : null}
      </header>

      {order || quote ? (
        <div className="mt-6 grid gap-6 sm:mt-8 lg:grid-cols-2">
          {order ? <RequestOrderPanel order={order} /> : null}
          {quote ? <RequestQuotePanel quote={quote} /> : null}
        </div>
      ) : null}

      <div className="mt-6 grid gap-6 sm:mt-8 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start xl:grid-cols-[minmax(0,1fr)_26rem]">
        <OrderPanel title="Messages" id="messages">
          <MessageThread messages={inquiry.messages} viewer="customer" customerName={inquiry.contact.name} />
          <div className="mt-6 border-t border-line pt-6">
            <ReplyBox inquiryId={inquiry.id} as="customer" token={token} />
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
  );
}
