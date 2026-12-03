import Link from "next/link";
import { Ban, CircleCheck, Clock, FileText, MessageCircle, PencilLine, XCircle } from "lucide-react";
import type { ReactNode } from "react";
import { dateKeyAt, formatDateKey } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { BakeryContact, ConvertedOrderSummary } from "@/modules/custom-orders";
import type { QuotationView } from "@/modules/custom-orders/types";
import { ArrowLink } from "@/components/brand/arrow-button";
import { OrderPanel } from "@/components/checkout/order-details";
import { StatusHero, type StatusTone } from "@/components/checkout/status-hero";
import { BakeryContactLinks } from "@/components/custom-orders/contact-links";
import { FULFILMENT_LABELS, formatEventDate } from "@/components/custom-orders/format";
import { QuoteResponse } from "@/components/custom-orders/quote-response";
import { RequestOrderPanel } from "@/components/custom-orders/request-progress";
import { DefinitionList } from "@/components/data/definition-list";
import { Paragraphs } from "@/components/data/markdown";
import { Button } from "@/components/ui/button";

/**
 * A quotation as its customer sees it through the private link (ARCHITECTURE §11.1 steps 3–5):
 * the priced lines, the deposit, how long it stays open, and the answer they can give.
 */

type QuoteState = "open" | "expired" | "withdrawn" | "declined" | "accepted";

function stateOf(quotation: QuotationView): QuoteState {
  if (quotation.status === "CONVERTED" || quotation.status === "ACCEPTED") return "accepted";
  if (quotation.status === "DECLINED") return "declined";
  if (quotation.status === "WITHDRAWN") return "withdrawn";
  if (quotation.isOpen) return "open";
  return "expired";
}

const HEADLINES: Record<QuoteState, { title: string; tone: StatusTone; icon: ReactNode }> = {
  open: { title: "Your quotation is ready", tone: "info", icon: <FileText /> },
  expired: { title: "This quotation has expired", tone: "neutral", icon: <Clock /> },
  withdrawn: { title: "This quotation was withdrawn", tone: "neutral", icon: <Ban /> },
  declined: { title: "You declined this quotation", tone: "neutral", icon: <XCircle /> },
  accepted: { title: "You accepted this quotation", tone: "success", icon: <CircleCheck /> },
};

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

function Row({ label, value, strong, tone }: { label: string; value: string; strong?: boolean; tone?: "success" }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4", strong ? "text-base" : "text-[0.9375rem]")}>
      <dt className={strong ? "font-semibold text-espresso" : "text-cocoa"}>{label}</dt>
      <dd className={cn("price-figures whitespace-nowrap", strong ? "text-lg text-espresso" : "font-medium text-espresso", tone === "success" && "text-success")}>{value}</dd>
    </div>
  );
}

/** The priced lines and totals of a quotation. Every figure comes from the stored quotation. */
export function QuotationLines({ quotation, taxLabel }: { quotation: QuotationView; taxLabel: string }) {
  const balance = quotation.total - quotation.depositAmount;
  return (
    <>
      <ul className="divide-y divide-line">
        {quotation.items.map((item) => (
          <li key={item.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-0.5 py-3 first:pt-0">
            <div className="min-w-0 flex-1 basis-40">
              <p className="font-medium break-words text-espresso">
                {item.description} <span className="font-normal text-muted">× {item.quantity}</span>
              </p>
              {item.quantity > 1 ? <p className="text-xs text-muted">{formatMoney(item.unitPrice)} each</p> : null}
            </div>
            <p className="price-figures shrink-0 text-espresso">{formatMoney(item.lineTotal)}</p>
          </li>
        ))}
      </ul>
      <dl className="mt-4 space-y-2 border-t border-line pt-4">
        <Row label="Subtotal" value={formatMoney(quotation.subtotal)} />
        {quotation.discount > 0 ? <Row label="Discount" value={`−${formatMoney(quotation.discount)}`} tone="success" /> : null}
        {quotation.fulfilmentMethod === "DELIVERY" || quotation.deliveryFee > 0 ? <Row label="Delivery" value={quotation.deliveryFee > 0 ? formatMoney(quotation.deliveryFee) : "Included"} /> : null}
        {quotation.tax > 0 ? <Row label={taxLabel || "Tax"} value={formatMoney(quotation.tax)} /> : null}
        <div className="border-t border-line pt-2.5">
          <Row label="Total" value={formatMoney(quotation.total)} strong />
        </div>
        {balance > 0 ? (
          <div className="space-y-2 border-t border-line pt-2.5">
            <Row label="Deposit to confirm" value={formatMoney(quotation.depositAmount)} strong />
            <Row label="Balance, paid later" value={formatMoney(balance)} />
          </div>
        ) : (
          <p className="text-sm text-cocoa">Paid in full when you accept.</p>
        )}
      </dl>
    </>
  );
}

export function QuoteView({
  token,
  quotation,
  order,
  taxLabel,
  conversationPath,
  contact,
}: {
  token: string;
  quotation: QuotationView;
  order: ConvertedOrderSummary | null;
  taxLabel: string;
  conversationPath: string;
  contact: BakeryContact | null;
}) {
  const eyebrow = `Quotation ${quotation.quoteNumber}${quotation.version > 1 ? ` · version ${quotation.version}` : ""}`;

  // A quotation being revised is back in draft: the customer sees that, never the unsent figures.
  if (quotation.status === "DRAFT") {
    return (
      <div className="flex flex-col gap-6 sm:gap-8">
        <StatusHero tone="info" icon={<PencilLine />} eyebrow={eyebrow} title="We are updating this quotation">
          <p>We are making changes and will email you the new version as soon as it is ready. Only the latest version can be accepted.</p>
        </StatusHero>
        <div className="flex flex-col gap-2 2xs:flex-row 2xs:flex-wrap">
          <ArrowLink href={conversationPath}>Message us about it</ArrowLink>
        </div>
      </div>
    );
  }

  const state = stateOf(quotation);
  const headline = HEADLINES[state];
  const validUntil = formatDateKey(dateKeyAt(quotation.validUntil));

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <StatusHero tone={headline.tone} icon={headline.icon} eyebrow={eyebrow} title={headline.title}>
        {state === "open" ? (
          <p>
            Thank you for your request, {firstName(quotation.customerName)}. Here is our offer. It is open until <span className="font-medium text-espresso">{validUntil}</span>.
          </p>
        ) : state === "expired" ? (
          <p>It was open until {validUntil}. Send us a message and we will prepare a new one for you.</p>
        ) : state === "withdrawn" ? (
          <p>We withdrew this offer. We will be in touch, or you can send us a message about your request.</p>
        ) : state === "declined" ? (
          <p>Thank you for letting us know. If you change your mind or would like something different, send us a message.</p>
        ) : (
          <p>Your order has been created. {order && order.status === "PENDING_PAYMENT" && order.amountDueNow > 0 ? "Pay the deposit to confirm it and secure your date." : "We will keep you posted as we prepare it."}</p>
        )}
      </StatusHero>

      {state === "declined" && quotation.declineReason ? (
        <p className="-mt-2 max-w-[60ch] rounded-control bg-ivory-deep px-4 py-3 text-sm break-words text-cocoa">Your reason: {quotation.declineReason}</p>
      ) : null}

      {state === "accepted" && order ? <RequestOrderPanel order={order} /> : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          <OrderPanel title="What we will make">
            <QuotationLines quotation={quotation} taxLabel={taxLabel} />
          </OrderPanel>
          {quotation.customerNote ? (
            <OrderPanel title="A note from us">
              <Paragraphs text={quotation.customerNote} className="gap-3 text-[0.9375rem] text-cocoa" />
            </OrderPanel>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          {state === "open" ? (
            <section aria-labelledby="quote-answer" className="min-w-0 rounded-card bg-white p-4 shadow-card 2xs:p-5 sm:p-7">
              <h2 id="quote-answer" className="text-h3">
                Ready to go ahead?
              </h2>
              <p className="mt-2 text-sm text-cocoa">
                {quotation.depositAmount < quotation.total ? (
                  <>
                    Accept to create your order, then pay the deposit of <span className="price-figures text-espresso">{formatMoney(quotation.depositAmount)}</span> to secure your date.
                  </>
                ) : (
                  <>
                    Accept to create your order, then pay <span className="price-figures text-espresso">{formatMoney(quotation.total)}</span> to secure your date.
                  </>
                )}
              </p>
              <div className="mt-5">
                <QuoteResponse token={token} quoteNumber={quotation.quoteNumber} total={quotation.total} deposit={quotation.depositAmount} />
              </div>
            </section>
          ) : null}

          <OrderPanel title="The details">
            <DefinitionList
              items={[
                { label: "For", value: formatEventDate(quotation.eventDate, quotation.eventTime) },
                { label: "Delivery or pickup", value: FULFILMENT_LABELS[quotation.fulfilmentMethod] },
                ...(quotation.fulfilmentNote ? [{ label: quotation.fulfilmentMethod === "DELIVERY" ? "Delivery to" : "Collection", value: quotation.fulfilmentNote }] : []),
                { label: "Open until", value: validUntil },
                { label: "Prepared for", value: quotation.customerName },
              ]}
            />
          </OrderPanel>

          <OrderPanel title="Questions?">
            <p className="text-sm text-cocoa">Ask us anything about this quotation on your request page, or contact us directly.</p>
            <div className="mt-4 flex flex-col gap-2">
              <Button asChild variant="secondary" fullWidth>
                <Link href={conversationPath}>
                  <MessageCircle aria-hidden />
                  Message us about it
                </Link>
              </Button>
            </div>
            <BakeryContactLinks contact={contact} className="mt-2" />
          </OrderPanel>
        </div>
      </div>
    </div>
  );
}
