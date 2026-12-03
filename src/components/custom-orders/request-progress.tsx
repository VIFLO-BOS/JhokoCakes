import Link from "next/link";
import { FileText, PackageCheck } from "lucide-react";
import type { ReactNode } from "react";
import { formatDateKey } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { ConvertedOrderSummary, CustomerQuoteSummary } from "@/modules/custom-orders";
import { ArrowLink } from "@/components/brand/arrow-button";
import { FitLabel } from "@/components/checkout/fit-label";
import { StatusBadge } from "@/components/data/status-badge";
import { Button } from "@/components/ui/button";

/**
 * Where a custom order request has got to beyond the conversation: the quotation that was sent,
 * and the order it became. Used on the customer's request page (private link or account).
 * Drafts never reach here: `quote` is only set once a quotation has been sent.
 */

function Panel({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="min-w-0 rounded-card bg-white p-4 shadow-card 2xs:p-5 sm:p-7">
      <div className="flex items-start gap-3">
        <span aria-hidden className="hidden size-10 shrink-0 place-items-center rounded-full bg-blush text-espresso 2xs:grid [&_svg]:size-5">
          {icon}
        </span>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </section>
  );
}

function Figures({ rows }: { rows: { label: string; value: string }[] }) {
  return (
    <dl className="mt-3 grid gap-x-6 gap-y-2 2xs:grid-cols-2">
      {rows.map((row) => (
        <div key={row.label} className="min-w-0">
          <dt className="text-sm text-muted">{row.label}</dt>
          <dd className="price-figures break-anywhere text-espresso">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function RequestOrderPanel({ order }: { order: ConvertedOrderSummary }) {
  const awaitingDeposit = order.status === "PENDING_PAYMENT" && order.amountDueNow > 0;
  const balanceDue = order.status !== "PENDING_PAYMENT" && order.status !== "CANCELLED" && order.status !== "EXPIRED" && order.amountDueNow > 0;
  return (
    <Panel icon={<PackageCheck />} title={`Order ${order.orderNumber}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="text-title break-anywhere">Order {order.orderNumber}</h2>
        <StatusBadge kind="order" status={order.status} size="sm" />
      </div>
      <p className="mt-1 text-sm text-cocoa">
        {awaitingDeposit ? "You accepted the quotation. Pay the deposit to confirm your order and secure your date." : "Your custom cake is now an order. Follow it from here or from your order emails."}
      </p>
      <Figures
        rows={[
          { label: "Total", value: formatMoney(order.total) },
          { label: awaitingDeposit ? "Due now" : "Paid", value: formatMoney(awaitingDeposit ? order.amountDueNow : order.amountPaid) },
        ]}
      />
      <div className="mt-5 flex flex-col gap-2 2xs:flex-row 2xs:flex-wrap">
        {awaitingDeposit || balanceDue ? (
          <ArrowLink href={order.payPath}>
            <FitLabel short={awaitingDeposit ? "Pay deposit" : "Pay balance"} full={`${awaitingDeposit ? "Pay the deposit of" : "Pay the balance of"} ${formatMoney(order.amountDueNow)}`} />
          </ArrowLink>
        ) : null}
        <Button asChild variant="secondary">
          <Link href={order.trackPath}>Track the order</Link>
        </Button>
      </div>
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

export function RequestQuotePanel({ quote }: { quote: CustomerQuoteSummary }) {
  const expired = !quote.isOpen && (quote.status === "SENT" || quote.status === "EXPIRED");
  return (
    <Panel icon={<FileText />} title={`Quotation ${quote.quoteNumber}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="text-title break-anywhere">Quotation {quote.quoteNumber}</h2>
        {quote.status !== "DRAFT" ? <StatusBadge kind="quotation" status={expired ? "EXPIRED" : quote.status} size="sm" /> : null}
      </div>
      <p className="mt-1 text-sm text-cocoa">{quoteSentence(quote)}</p>
      {quote.status !== "DRAFT" ? (
        <Figures
          rows={[
            { label: "Total", value: formatMoney(quote.total) },
            { label: "Deposit to confirm", value: formatMoney(quote.depositAmount) },
          ]}
        />
      ) : null}
      {quote.status !== "DRAFT" ? (
        <div className="mt-5 flex flex-col gap-2 2xs:flex-row 2xs:flex-wrap">
          {quote.isOpen ? (
            <ArrowLink href={quote.path}>
              <FitLabel short="Review quote" full="Review and accept" />
            </ArrowLink>
          ) : (
            <Button asChild variant="secondary">
              <Link href={quote.path}>View the quotation</Link>
            </Button>
          )}
        </div>
      ) : null}
    </Panel>
  );
}
