import type { Metadata } from "next";
import Link from "next/link";
import { formatInstant } from "@/lib/dates";
import { formatPhone } from "@/lib/phone";
import { getCurrentUser } from "@/server/auth/session";
import { readParam, type SearchParams } from "@/modules/analytics/params";
import { getCustomerInquiryDetail } from "@/modules/custom-orders";
import { PageIntro } from "@/components/content/page-intro";
import { StatusScreen, inlineLink } from "@/components/content/parts";
import { BakeryContactLinks } from "@/components/custom-orders/contact-links";
import { CUSTOMER_STATUS_COPY, PREFERRED_CONTACT_LABELS } from "@/components/custom-orders/format";
import { InquiryBrief } from "@/components/custom-orders/inquiry-brief";
import { InquiryPhotos } from "@/components/custom-orders/inquiry-photos";
import { MessageThread } from "@/components/custom-orders/message-thread";
import { Panel } from "@/components/custom-orders/panel";
import { ReplyBox } from "@/components/custom-orders/reply-box";
import { RequestOrderPanel, RequestQuotePanel } from "@/components/custom-orders/request-progress";
import { DefinitionList } from "@/components/data/definition-list";
import { StatusBadge } from "@/components/data/status-badge";
import { MotionRoot, Reveal } from "@/components/motion/reveal";
import { PillLink } from "@/components/noir/pill-button";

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
      <MotionRoot>
        <StatusScreen
          tag="Custom cakes"
          title="We could not open this request"
          actions={
            <>
              {user ? <PillLink href="/account/custom-orders">Your custom orders</PillLink> : <PillLink href={`/login?next=${encodeURIComponent(`/custom-order/request/${id}${token ? `?t=${token}` : ""}`)}`}>Sign in</PillLink>}
              <PillLink href="/contact" variant="outline">
                Contact us
              </PillLink>
            </>
          }
        >
          <p>The link may be incomplete or out of date. Open it again from the email we sent you, or sign in to the account you used for the request.</p>
        </StatusScreen>
      </MotionRoot>
    );
  }

  const { inquiry, images, quote, order, contact } = detail;
  const owns = Boolean(user && inquiry.userId === user.id);
  // One gold button a screen: when there is a quotation to accept or money to pay, that is the page's main action and sending a message is the quiet one.
  const payDue = Boolean(order && order.amountDueNow > 0 && order.status !== "CANCELLED" && order.status !== "EXPIRED");
  const mainElsewhere = payDue || Boolean(quote?.isOpen);

  return (
    <MotionRoot>
      <PageIntro
        align="left"
        tag={`Request ${inquiry.reference}`}
        title="Your custom cake request"
        intro={inquiry.status === "quoted" && quote?.status === "DRAFT" ? "We are updating your quotation and will email you the new version soon." : CUSTOMER_STATUS_COPY[inquiry.status]}
      >
        <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
          <StatusBadge kind="inquiry" status={inquiry.status} />
          <span className="text-fg-60">Sent {formatInstant(inquiry.createdAt)}</span>
        </div>
        {owns ? (
          <p className="mt-2">
            <Link href="/account/custom-orders" className={`${inlineLink} inline-flex min-h-11 items-center`}>
              All your custom orders
            </Link>
          </p>
        ) : null}
      </PageIntro>

      <div className="container-site flex flex-col gap-6 pt-12 pb-10 min-[50.625rem]:pt-16">
        {order || quote ? (
          <Reveal onLoad y={30} delay={0.45} className="grid gap-6 lg:grid-cols-2">
            {order ? <RequestOrderPanel order={order} tone="noir" /> : null}
            {quote ? <RequestQuotePanel quote={quote} tone="noir" /> : null}
          </Reveal>
        ) : null}

        <Reveal onLoad y={30} delay={0.5} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start xl:grid-cols-[minmax(0,1fr)_26rem]">
          <Panel title="Messages" id="messages">
            <MessageThread messages={inquiry.messages} viewer="customer" customerName={inquiry.contact.name} tone="noir" />
            <div aria-hidden="true" className="rule-fade-start my-7" />
            <ReplyBox inquiryId={inquiry.id} as="customer" token={token} pill={mainElsewhere ? "outline" : "gold"} />
          </Panel>

          <div className="flex min-w-0 flex-col gap-6">
            <Panel title="Your brief">
              <InquiryBrief inquiry={inquiry} tone="noir" />
            </Panel>
            <Panel title="Reference photos">
              <InquiryPhotos images={images} tone="noir" />
            </Panel>
            <Panel title="Your details">
              <DefinitionList
                items={[
                  { label: "Name", value: inquiry.contact.name },
                  { label: "Email", value: inquiry.contact.email },
                  { label: "Phone", value: formatPhone(inquiry.contact.phone) },
                  { label: "Contact by", value: PREFERRED_CONTACT_LABELS[inquiry.contact.preferredContact] },
                ]}
              />
            </Panel>
            <Panel title="Talk to us">
              <p className="mb-5 text-fg-80">Quote {inquiry.reference} and we will find your request straight away.</p>
              <BakeryContactLinks contact={contact} tone="noir" />
            </Panel>
          </div>
        </Reveal>
      </div>
    </MotionRoot>
  );
}
