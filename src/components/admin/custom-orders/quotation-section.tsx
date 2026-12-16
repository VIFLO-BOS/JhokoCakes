import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { dateKeyAt, formatDateKey, formatInstant } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { StaffInquiryDetail } from "@/modules/custom-orders";
import type { QuotationView } from "@/modules/custom-orders/types";
import { QuotationWorkbench, type SavedQuotation } from "@/components/admin/custom-orders/quotation-workbench";
import { FULFILMENT_LABELS, formatEventDate } from "@/components/custom-orders/format";
import { QuotationLines } from "@/components/custom-orders/quote-view";
import { DefinitionList, type DefinitionItem } from "@/components/data/definition-list";
import { StatusBadge } from "@/components/data/status-badge";
import { Alert } from "@/components/ui/alert";
import { Panel, PanelHeader } from "@/components/ui/card";

const linkClasses = "inline-flex min-h-11 items-center gap-1 font-medium text-espresso underline decoration-line-strong underline-offset-4 hover:decoration-espresso";

/** Where the quotation stands, in a sentence or two for staff. */
function StateNotice({ quotation, nextVersion, orderNumber }: { quotation: QuotationView; nextVersion: number; orderNumber: string | null }) {
  const validUntil = formatDateKey(dateKeyAt(quotation.validUntil), "medium");
  switch (quotation.status) {
    case "DRAFT":
      return quotation.sentAt ? (
        <Alert tone="warning" title="Editing a sent quotation">
          The customer sees &ldquo;We are updating this quotation&rdquo; until you send version {nextVersion}. Their old link cannot be accepted meanwhile.
        </Alert>
      ) : (
        <Alert tone="neutral" title="Draft, not sent">
          The customer cannot see it yet. Check the figures below, then send it.
        </Alert>
      );
    case "SENT":
      return quotation.isOpen ? (
        <Alert tone="info" title={`Sent ${quotation.sentAt ? formatInstant(quotation.sentAt) : ""}`}>
          Open until {validUntil}. Waiting for {quotation.customerName} to accept or decline.
        </Alert>
      ) : (
        <Alert tone="warning" title="Past its validity date">
          It was open until {validUntil} and can no longer be accepted. Revise it with a later date to make a new offer.
        </Alert>
      );
    case "EXPIRED":
      return (
        <Alert tone="neutral" title="Expired">
          It was open until {validUntil}. Revise it with a later date and send it again if the customer still wants the cake.
        </Alert>
      );
    case "DECLINED":
      return (
        <Alert tone="danger" title={`Declined${quotation.respondedAt ? ` ${formatInstant(quotation.respondedAt)}` : ""}`}>
          {quotation.declineReason ? <>Their reason: &ldquo;{quotation.declineReason}&rdquo; </> : "No reason given. "}
          You can revise it and send a new version.
        </Alert>
      );
    case "WITHDRAWN":
      return (
        <Alert tone="neutral" title="Withdrawn">
          The customer&apos;s link says it was withdrawn. Revise it to send a new offer.
        </Alert>
      );
    case "ACCEPTED":
    case "CONVERTED":
      return (
        <Alert tone="success" title={`Accepted${quotation.respondedAt ? ` ${formatInstant(quotation.respondedAt)}` : ""}`}>
          {orderNumber ? `It became order ${orderNumber}. ` : ""}An accepted quotation can no longer be changed; manage everything from the order.
          {quotation.orderId ? (
            <span className="mt-1 block">
              <Link href={`/admin/orders/${quotation.orderId}`} className={linkClasses}>
                Open the order
                <ArrowUpRight aria-hidden="true" className="size-4" />
              </Link>
            </span>
          ) : null}
        </Alert>
      );
  }
}

/** The quotation's stored figures and terms: exactly what the server saved (and, once sent, what the customer sees). */
function SavedFigures({ quotation, taxLabel }: { quotation: QuotationView; taxLabel: string }) {
  const heading = quotation.status === "DRAFT" ? "Saved draft" : `Version ${quotation.version}${quotation.status === "SENT" ? ", as sent" : ""}`;
  const terms: DefinitionItem[] = [
    { label: "For", value: formatEventDate(quotation.eventDate, quotation.eventTime) },
    { label: "Delivery or pickup", value: FULFILMENT_LABELS[quotation.fulfilmentMethod] },
    ...(quotation.fulfilmentNote ? [{ label: quotation.fulfilmentMethod === "DELIVERY" ? "Deliver to" : "Collection", value: quotation.fulfilmentNote }] : []),
    { label: "Open until", value: formatDateKey(dateKeyAt(quotation.validUntil)) },
  ];
  if (quotation.customerNote) terms.push({ label: "Note to the customer", value: <span className="whitespace-pre-line">{quotation.customerNote}</span> });
  if (quotation.internalNote) terms.push({ label: "Internal note", value: <span className="whitespace-pre-line">{quotation.internalNote}</span> });

  return (
    <div className="grid min-w-0 gap-4">
      <h3 className="text-sm font-semibold text-espresso">{heading}</h3>
      <div className="min-w-0 rounded-control border border-line p-4">
        <QuotationLines quotation={quotation} taxLabel={taxLabel} />
      </div>
      <DefinitionList items={terms} />
    </div>
  );
}

function RevisionHistory({ revisions, quotation }: { revisions: StaffInquiryDetail["revisions"]; quotation: QuotationView }) {
  if (revisions.length === 0) return null;
  return (
    <div className="min-w-0 border-t border-line pt-5">
      <h3 className="text-sm font-semibold text-espresso">Versions sent</h3>
      <p className="mt-0.5 text-sm text-muted">Each send is kept exactly as the customer received it. Only the latest can be accepted.</p>
      <ol className="mt-3 grid min-w-0 gap-2">
        {revisions.map((revision) => {
          const live = revision.version === quotation.version && quotation.status !== "DRAFT";
          return (
            <li key={revision.version} className="min-w-0 rounded-control bg-ivory-deep px-4 py-3 text-sm">
              <p className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <span className="font-semibold text-espresso">
                  Version {revision.version}
                  {live ? <span className="ml-2 font-normal text-muted">(current)</span> : null}
                </span>
                <span className="price-figures text-espresso">{formatMoney(revision.total)}</span>
              </p>
              <p className="mt-0.5 break-anywhere text-muted">
                Sent {formatInstant(revision.createdAt)}
                {revision.createdByName ? ` by ${revision.createdByName}` : ""}
              </p>
              {revision.note ? <p className="mt-1 break-words whitespace-pre-line text-cocoa">{revision.note}</p> : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export interface QuotationSectionProps {
  detail: StaffInquiryDetail;
  canQuote: boolean;
  /** The order number, once the quotation became an order. */
  orderNumber: string | null;
}

/** The quotation panel of a request: where it stands, the saved figures, the builder for managers, and what was sent. */
export function QuotationSection({ detail, canQuote, orderNumber }: QuotationSectionProps) {
  const { quotation, revisions } = detail;
  const sentVersions = new Set(revisions.map((revision) => revision.version));
  const nextVersion = quotation ? (sentVersions.has(quotation.version) ? quotation.version + 1 : quotation.version) : 1;
  const taxLabel = detail.tax.label;

  const saved: SavedQuotation | null = quotation
    ? {
        id: quotation.id,
        quoteNumber: quotation.quoteNumber,
        status: quotation.status,
        version: quotation.version,
        total: quotation.total,
        depositAmount: quotation.depositAmount,
        customerName: quotation.customerName,
        customerEmail: quotation.customerEmail,
        validUntil: dateKeyAt(quotation.validUntil),
        wasSent: quotation.sentAt !== null,
        nextVersion,
      }
    : null;

  return (
    <Panel>
      <PanelHeader
        title="Quotation"
        description={quotation ? `${quotation.quoteNumber}${quotation.version > 1 || quotation.sentAt ? ` · version ${quotation.version}` : ""}` : "Not started"}
        action={quotation ? <StatusBadge kind="quotation" status={quotation.status} /> : null}
      />

      <div className="grid min-w-0 gap-5">
        {quotation ? <StateNotice quotation={quotation} nextVersion={nextVersion} orderNumber={orderNumber} /> : null}

        {canQuote ? (
          <QuotationWorkbench
            // A fresh builder whenever the saved quotation changes, so it starts from the server's values.
            key={quotation ? `${quotation.id}:${quotation.status}:${quotation.updatedAt.toISOString()}` : "new"}
            inquiryId={detail.inquiry.id}
            quotation={saved}
            defaults={detail.quoteForm}
            tax={detail.tax}
            depositPercent={detail.depositPercent}
            today={detail.today}
            customerQuoteUrl={detail.customerQuoteUrl}
          >
            {quotation ? <SavedFigures quotation={quotation} taxLabel={taxLabel} /> : null}
          </QuotationWorkbench>
        ) : (
          <>
            <Alert tone="neutral" title="Managers prepare quotations">
              Your role can read the quotation but not prepare, send or withdraw it. Ask a manager if the customer needs a change.
            </Alert>
            {quotation ? <SavedFigures quotation={quotation} taxLabel={taxLabel} /> : <p className="text-sm text-muted">No quotation has been started for this request yet.</p>}
          </>
        )}

        {quotation ? <RevisionHistory revisions={revisions} quotation={quotation} /> : null}
      </div>
    </Panel>
  );
}
