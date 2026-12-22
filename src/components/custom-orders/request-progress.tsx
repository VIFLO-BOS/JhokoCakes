import Link from "next/link";
import { FileText, PackageCheck } from "lucide-react";
import type { ReactNode } from "react";
import { formatDateKey } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { ConvertedOrderSummary, CustomerQuoteSummary } from "@/modules/custom-orders";
import { IconTile } from "@/components/content/parts";
import { Money } from "@/components/data/money";
import { StatusBadge } from "@/components/data/status-badge";
import { PillLink } from "@/components/noir/pill-button";
import { Button } from "@/components/ui/button";

/**
 * Where a custom order request has got to beyond the conversation: the quotation that was sent,
 * and the order it became. Used on the customer's request page (private link or account).
 * Drafts never reach here: `quote` is only set once a quotation has been sent.
 *
 * `tone="noir"` draws the panel in the dark storefront's vocabulary (glow card, pill buttons).
 * Without it the panel uses the older names, which also read on a light page (the account pages
 * until they are rebuilt).
 */

type Tone = "noir" | undefined;

function Panel({ tone, icon, title, children }: { tone: Tone; icon: ReactNode; title: string; children: ReactNode }) {
  if (tone === "noir") {
    return (
      <section aria-label={title} className="card-noir glow-foot min-w-0 p-4 2xs:p-6 min-[50.625rem]:p-8">
        <div className="flex items-start gap-4">
          <IconTile className="hidden 2xs:grid">{icon}</IconTile>
          <div className="min-w-0 flex-1">{children}</div>
        </div>
      </section>
    );
  }
  return (
    <section aria-label={title} className="min-w-0 rounded-card border border-line bg-white p-4 shadow-card 2xs:p-5 sm:p-7">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="hidden size-10 shrink-0 place-items-center rounded-full bg-blush text-espresso 2xs:grid [&_svg]:size-5">
          {icon}
        </span>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </section>
  );
}

function Heading({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <h2 className={cn("break-anywhere", tone === "noir" ? "text-item-title text-fg" : "font-display text-lg font-medium text-espresso")}>{children}</h2>;
}

function Sentence({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <p className={tone === "noir" ? "mt-2 text-fg-80" : "mt-1 text-sm text-cocoa"}>{children}</p>;
}

function Figures({ tone, rows }: { tone: Tone; rows: { label: string; amount: number }[] }) {
  return (
    <dl className={cn("grid gap-x-6 gap-y-3 2xs:grid-cols-2", tone === "noir" ? "mt-5" : "mt-3")}>
      {rows.map((row) => (
        <div key={row.label} className="min-w-0">
          <dt className={tone === "noir" ? "text-sm text-fg-60" : "text-sm text-muted"}>{row.label}</dt>
          <dd className={cn("break-anywhere", tone === "noir" ? "mt-0.5 text-lg text-fg" : "text-espresso")}>
            <Money amount={row.amount} className="whitespace-normal" />
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** A row of links: one may be the page's main action. */
function Actions({ tone, links }: { tone: Tone; links: { href: string; label: string; main?: boolean }[] }) {
  if (links.length === 0) return null;
  if (tone === "noir") {
    return (
      <div className="mt-7 flex flex-col gap-3 xs:flex-row xs:flex-wrap">
        {links.map((link) => (
          <PillLink key={link.href} href={link.href} variant={link.main ? "gold" : "outline"}>
            {link.label}
          </PillLink>
        ))}
      </div>
    );
  }
  return (
    <div className="mt-5 flex flex-col gap-2 2xs:flex-row 2xs:flex-wrap">
      {links.map((link) => (
        <Button key={link.href} asChild variant={link.main ? "primary" : "secondary"} className="whitespace-normal">
          <Link href={link.href}>{link.label}</Link>
        </Button>
      ))}
    </div>
  );
}

export function RequestOrderPanel({ order, tone }: { order: ConvertedOrderSummary; tone?: "noir" }) {
  const awaitingDeposit = order.status === "PENDING_PAYMENT" && order.amountDueNow > 0;
  const balanceDue = order.status !== "PENDING_PAYMENT" && order.status !== "CANCELLED" && order.status !== "EXPIRED" && order.amountDueNow > 0;
  return (
    <Panel tone={tone} icon={<PackageCheck />} title={`Order ${order.orderNumber}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <Heading tone={tone}>Order {order.orderNumber}</Heading>
        <StatusBadge kind="order" status={order.status} size={tone === "noir" ? "md" : "sm"} />
      </div>
      <Sentence tone={tone}>
        {awaitingDeposit ? "You accepted the quotation. Pay the deposit to confirm your order and secure your date." : "Your custom cake is now an order. Follow it from here or from your order emails."}
      </Sentence>
      <Figures
        tone={tone}
        rows={[
          { label: "Total", amount: order.total },
          { label: awaitingDeposit ? "Due now" : "Paid", amount: awaitingDeposit ? order.amountDueNow : order.amountPaid },
        ]}
      />
      <Actions
        tone={tone}
        links={[
          // The amount is in the figures just above, so the button does not repeat it.
          ...(awaitingDeposit || balanceDue ? [{ href: order.payPath, label: awaitingDeposit ? "Pay the deposit" : "Pay the balance", main: true }] : []),
          { href: order.trackPath, label: "Track the order" },
        ]}
      />
    </Panel>
  );
}

function quoteSentence(quote: CustomerQuoteSummary): string {
  if (quote.isOpen) return `Look it over and accept it by ${formatDateKey(quote.validUntil)} to go ahead.`;
  switch (quote.status) {
    case "DECLINED":
      return "You declined this quotation. Send us a message if you would like us to look at it again.";
    case "WITHDRAWN":
      return "We withdrew this quotation. We will be in touch, or send us a message.";
    case "CONVERTED":
    case "ACCEPTED":
      return "You accepted this quotation.";
    case "DRAFT":
      return "We are updating this quotation and will send you the new version soon.";
    default:
      return "This quotation has expired. Send us a message and we will prepare a new one.";
  }
}

export function RequestQuotePanel({ quote, tone }: { quote: CustomerQuoteSummary; tone?: "noir" }) {
  const expired = !quote.isOpen && (quote.status === "SENT" || quote.status === "EXPIRED");
  return (
    <Panel tone={tone} icon={<FileText />} title={`Quotation ${quote.quoteNumber}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <Heading tone={tone}>Quotation {quote.quoteNumber}</Heading>
        {quote.status !== "DRAFT" ? <StatusBadge kind="quotation" status={expired ? "EXPIRED" : quote.status} size={tone === "noir" ? "md" : "sm"} /> : null}
      </div>
      <Sentence tone={tone}>{quoteSentence(quote)}</Sentence>
      {quote.status !== "DRAFT" ? (
        <>
          <Figures
            tone={tone}
            rows={[
              { label: "Total", amount: quote.total },
              { label: "Deposit to confirm", amount: quote.depositAmount },
            ]}
          />
          <Actions tone={tone} links={[quote.isOpen ? { href: quote.path, label: "Review and accept", main: true } : { href: quote.path, label: "View the quotation" }]} />
        </>
      ) : null}
    </Panel>
  );
}
