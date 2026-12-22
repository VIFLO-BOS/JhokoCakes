import { dateKeyAt, formatDateKey } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { BakeryContact, ConvertedOrderSummary } from "@/modules/custom-orders";
import type { QuotationView } from "@/modules/custom-orders/types";
import { PageIntro } from "@/components/content/page-intro";
import { BakeryContactLinks } from "@/components/custom-orders/contact-links";
import { FULFILMENT_LABELS, formatEventDate } from "@/components/custom-orders/format";
import { Panel } from "@/components/custom-orders/panel";
import { QuoteResponse } from "@/components/custom-orders/quote-response";
import { RequestOrderPanel } from "@/components/custom-orders/request-progress";
import { DefinitionList } from "@/components/data/definition-list";
import { Paragraphs } from "@/components/data/markdown";
import { Money } from "@/components/data/money";
import { Reveal } from "@/components/motion/reveal";
import { PillLink } from "@/components/noir/pill-button";

/**
 * A quotation as its customer sees it through the private link (ARCHITECTURE §11.1 steps 3 to 5):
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

const HEADLINES: Record<QuoteState, string> = {
  open: "Your quotation is ready",
  expired: "This quotation has expired",
  withdrawn: "This quotation was withdrawn",
  declined: "You declined this quotation",
  accepted: "You accepted this quotation",
};

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

type Tone = "noir" | undefined;

function Row({ label, amount, text, strong, success, tone }: { label: string; amount?: number; text?: string; strong?: boolean; success?: boolean; tone: Tone }) {
  const noir = tone === "noir";
  return (
    <div className={cn("flex items-baseline justify-between gap-4", strong ? "text-base" : noir ? "text-base" : "text-[0.9375rem]")}>
      <dt className={noir ? (strong ? "font-medium text-fg" : "text-fg-60") : strong ? "font-semibold text-espresso" : "text-cocoa"}>{label}</dt>
      <dd className={cn("whitespace-nowrap", noir ? (strong ? "price-figures text-lg text-fg" : "text-fg-80") : strong ? "text-lg text-espresso" : "font-medium text-espresso", success && "text-success")}>
        {amount !== undefined ? (
          <>
            {success ? "−" : null}
            <Money amount={amount} />
          </>
        ) : (
          text
        )}
      </dd>
    </div>
  );
}

/**
 * The priced lines and totals of a quotation. Every figure comes from the stored quotation.
 * Shown on the storefront (`tone="noir"`, the dark colours) and in the dashboard (no tone: the
 * older names, which read on the light page).
 */
export function QuotationLines({ quotation, taxLabel, tone }: { quotation: QuotationView; taxLabel: string; tone?: "noir" }) {
  const balance = quotation.total - quotation.depositAmount;
  const noir = tone === "noir";
  const rule = noir ? "border-hair-10" : "border-line";
  return (
    <>
      <ul className={cn("divide-y", noir ? "divide-hair-10" : "divide-line")}>
        {quotation.items.map((item) => (
          <li key={item.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-0.5 py-3 first:pt-0">
            <div className="min-w-0 flex-1 basis-40">
              <p className={cn("font-medium break-words", noir ? "text-fg" : "text-espresso")}>
                {item.description} <span className={cn("font-normal", noir ? "text-fg-60" : "text-muted")}>× {item.quantity}</span>
              </p>
              {item.quantity > 1 ? (
                <p className={noir ? "text-sm text-fg-60" : "text-sm text-muted"}>
                  <Money amount={item.unitPrice} /> each
                </p>
              ) : null}
            </div>
            <p className={cn("shrink-0", noir ? "text-fg-80" : "text-espresso")}>
              <Money amount={item.lineTotal} />
            </p>
          </li>
        ))}
      </ul>
      <dl className={cn("mt-4 space-y-2 border-t pt-4", rule)}>
        <Row tone={tone} label="Subtotal" amount={quotation.subtotal} />
        {quotation.discount > 0 ? <Row tone={tone} label="Discount" amount={quotation.discount} success /> : null}
        {quotation.fulfilmentMethod === "DELIVERY" || quotation.deliveryFee > 0 ? quotation.deliveryFee > 0 ? <Row tone={tone} label="Delivery" amount={quotation.deliveryFee} /> : <Row tone={tone} label="Delivery" text="Included" /> : null}
        {quotation.tax > 0 ? <Row tone={tone} label={taxLabel || "Tax"} amount={quotation.tax} /> : null}
        <div className={cn("border-t pt-2.5", rule)}>
          <Row tone={tone} label="Total" amount={quotation.total} strong />
        </div>
        {balance > 0 ? (
          <div className={cn("space-y-2 border-t pt-2.5", rule)}>
            <Row tone={tone} label="Deposit to confirm" amount={quotation.depositAmount} strong />
            <Row tone={tone} label="Balance, paid later" amount={balance} />
          </div>
        ) : (
          <p className={noir ? "text-fg-60" : "text-sm text-cocoa"}>Paid in full when you accept.</p>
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
  // The version sits in the details list, so the tag pill stays on one line on a phone.
  const tag = `Quotation ${quotation.quoteNumber}`;

  // A quotation being revised is back in draft: the customer sees that, never the unsent figures.
  if (quotation.status === "DRAFT") {
    return (
      <>
        <PageIntro align="left" tag={tag} title="We are updating this quotation" intro="We are making changes and will email you the new version as soon as it is ready. Only the latest version can be accepted.">
          <div className="mt-10 flex w-full xs:w-auto">
            <PillLink href={conversationPath}>Message us about it</PillLink>
          </div>
        </PageIntro>
        <div className="pb-10" />
      </>
    );
  }

  const state = stateOf(quotation);
  const validUntil = formatDateKey(dateKeyAt(quotation.validUntil));
  const awaitingPayment = Boolean(order && order.status === "PENDING_PAYMENT" && order.amountDueNow > 0);
  const lead =
    state === "open"
      ? `Thank you for your request, ${firstName(quotation.customerName)}. Here is our offer. It is open until ${validUntil}.`
      : state === "expired"
        ? `It was open until ${validUntil}. Send us a message and we will prepare a new one for you.`
        : state === "withdrawn"
          ? "We withdrew this offer. We will be in touch, or you can send us a message about your request."
          : state === "declined"
            ? "Thank you for letting us know. If you change your mind or would like something different, send us a message."
            : `Your order has been created. ${awaitingPayment ? "Pay the deposit to confirm it and secure your date." : "We will keep you posted as we prepare it."}`;

  return (
    <>
      <PageIntro align="left" tag={tag} title={HEADLINES[state]} intro={lead}>
        {state === "declined" && quotation.declineReason ? <p className="mt-6 max-w-[36.5rem] rounded-xl border border-hair-10 bg-noir-tile px-4 py-3 break-words text-fg-80">Your reason: {quotation.declineReason}</p> : null}
      </PageIntro>

      <div className="container-site flex flex-col gap-6 pt-12 pb-10 min-[50.625rem]:pt-16">
        {state === "accepted" && order ? (
          <Reveal onLoad y={30} delay={0.45}>
            <RequestOrderPanel order={order} tone="noir" />
          </Reveal>
        ) : null}

        <Reveal onLoad y={30} delay={0.5} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
          <div className="flex min-w-0 flex-col gap-6">
            <Panel title="What we will make">
              <QuotationLines quotation={quotation} taxLabel={taxLabel} tone="noir" />
            </Panel>
            {quotation.customerNote ? (
              <Panel title="A note from us">
                <Paragraphs text={quotation.customerNote} className="gap-3 text-fg-80" />
              </Panel>
            ) : null}
          </div>

          <div className="flex min-w-0 flex-col gap-6">
            {state === "open" ? (
              <Panel id="quote-answer" title="Accept or decline" glow>
                <p className="text-fg-80">
                  {quotation.depositAmount < quotation.total ? (
                    <>
                      Accept to create your order, then pay the deposit of <Money amount={quotation.depositAmount} className="text-fg" /> to secure your date.
                    </>
                  ) : (
                    <>
                      Accept to create your order, then pay <Money amount={quotation.total} className="text-fg" /> to secure your date.
                    </>
                  )}
                </p>
                <div className="mt-6">
                  <QuoteResponse token={token} quoteNumber={quotation.quoteNumber} total={quotation.total} deposit={quotation.depositAmount} />
                </div>
              </Panel>
            ) : null}

            <Panel title="The details">
              <DefinitionList
                items={[
                  { label: "For", value: formatEventDate(quotation.eventDate, quotation.eventTime) },
                  { label: "Delivery or pickup", value: FULFILMENT_LABELS[quotation.fulfilmentMethod] },
                  ...(quotation.fulfilmentNote ? [{ label: quotation.fulfilmentMethod === "DELIVERY" ? "Delivery to" : "Collection", value: quotation.fulfilmentNote }] : []),
                  { label: "Open until", value: validUntil },
                  ...(quotation.version > 1 ? [{ label: "Version", value: String(quotation.version) }] : []),
                  { label: "Prepared for", value: quotation.customerName },
                ]}
              />
            </Panel>

            <Panel title="Questions about this quotation">
              <p className="text-fg-80">Ask on your request page, or contact us directly.</p>
              <div className="mt-5 flex flex-col gap-3">
                <PillLink href={conversationPath} variant="outline" full="always">
                  Message us about it
                </PillLink>
              </div>
              <BakeryContactLinks contact={contact} tone="noir" className="mt-3" />
            </Panel>
          </div>
        </Reveal>
      </div>
    </>
  );
}
