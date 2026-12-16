"use client";

import { Ban, ExternalLink, PencilLine, Send } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { formatDateKey } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { QuotationInput, QuotationView } from "@/modules/custom-orders/types";
import { sendQuotation, withdrawQuotation } from "@/modules/custom-orders/actions";
import { CharCount, ConfirmAction } from "@/components/admin/catalog/shared";
import { QuotationBuilder } from "@/components/admin/custom-orders/quotation-builder";
import type { QuotationTax } from "@/components/admin/custom-orders/quotation-form";
import { CopyButton } from "@/components/data/copy-button";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/** What the workbench needs to know about the saved quotation. Figures are the server's. */
export type SavedQuotation = Pick<QuotationView, "id" | "quoteNumber" | "status" | "version" | "total" | "depositAmount" | "customerName" | "customerEmail"> & {
  /** "YYYY-MM-DD", the last day it can be accepted. */
  validUntil: string;
  /** True once any version has gone to the customer. */
  wasSent: boolean;
  /** The version number the next send will carry. */
  nextVersion: number;
};

export interface QuotationWorkbenchProps {
  inquiryId: string;
  quotation: SavedQuotation | null;
  defaults: QuotationInput;
  tax: QuotationTax;
  depositPercent: number;
  today: string;
  /** The private link the customer was sent, while one is live. */
  customerQuoteUrl: string | null;
  /** The saved figures, rendered on the server. */
  children?: ReactNode;
}

const SEND_NOTE_MAX = 300;

/**
 * The manager's controls for a request's quotation: build or edit it, send it (a new version when
 * it was sent before), share the customer's link, and withdraw it.
 */
export function QuotationWorkbench({ inquiryId, quotation, defaults, tax, depositPercent, today, customerQuoteUrl, children }: QuotationWorkbenchProps) {
  const [editing, setEditing] = useState(quotation === null);
  const [note, setNote] = useState("");
  const noteId = useId();

  const status = quotation?.status ?? null;
  const locked = status === "CONVERTED" || status === "ACCEPTED";
  const canSend = status === "DRAFT";
  const canWithdraw = status === "SENT" || status === "EXPIRED" || (status === "DRAFT" && quotation?.wasSent === true);
  const revising = quotation !== null && quotation.wasSent && status !== "DRAFT";
  const editLabel = status === "DRAFT" ? "Edit draft" : status === "DECLINED" || status === "WITHDRAWN" || status === "EXPIRED" ? "Revise and resend" : "Revise";
  const mode = quotation === null ? "new" : status === "DRAFT" ? "draft" : "revise";
  const sendLabel = quotation && quotation.nextVersion > 1 ? `Send version ${quotation.nextVersion}` : "Send to customer";

  return (
    <div className="grid min-w-0 gap-5">
      {children}

      {customerQuoteUrl && !editing ? (
        <div className="grid min-w-0 gap-2 rounded-control border border-line px-4 py-3">
          <p className="text-sm font-medium text-espresso">The customer&apos;s link</p>
          <p className="text-sm text-muted">Private to {quotation?.customerName ?? "the customer"}. Share it by WhatsApp if the email has not arrived.</p>
          <div className="flex min-w-0 flex-col gap-2 2xs:flex-row 2xs:flex-wrap">
            <CopyButton value={customerQuoteUrl} label="Copy link" size="sm" className="min-h-11" />
            <Button asChild variant="ghost" size="sm" className="min-h-11">
              <a href={customerQuoteUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink aria-hidden="true" />
                Customer view
              </a>
            </Button>
          </div>
        </div>
      ) : null}

      {quotation && !locked && !editing ? (
        <div className="flex min-w-0 flex-col gap-2 2xs:flex-row 2xs:flex-wrap">
          {canSend ? (
            <ConfirmAction
              tone="default"
              title={quotation.nextVersion > 1 ? `Send version ${quotation.nextVersion} of ${quotation.quoteNumber}?` : `Send quotation ${quotation.quoteNumber}?`}
              description={
                <>
                  {quotation.customerName} ({quotation.customerEmail}) gets an email with a private link to view and accept it: {formatMoney(quotation.total)} in total,{" "}
                  {quotation.depositAmount >= quotation.total ? "paid in full" : `${formatMoney(quotation.depositAmount)} deposit`}, open until {formatDateKey(quotation.validUntil, "medium")}.
                  {quotation.nextVersion > 1 ? " Earlier links will say the quotation was updated and point to this version." : ""}
                </>
              }
              confirmLabel={sendLabel}
              success={`Quotation sent to ${quotation.customerEmail}`}
              action={() => sendQuotation({ quotationId: quotation.id, note })}
              onDone={() => setNote("")}
              trigger={
                <Button>
                  <Send aria-hidden="true" />
                  {sendLabel}
                </Button>
              }
            >
              <div className="grid min-w-0 gap-1.5">
                <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3">
                  <Label htmlFor={noteId}>What changed</Label>
                  <span className="text-xs text-muted">Optional</span>
                </div>
                <Textarea id={noteId} rows={2} maxLength={SEND_NOTE_MAX} value={note} onChange={(event) => setNote(event.target.value)} aria-describedby={`${noteId}-hint`} placeholder="For example: added 24 cupcakes" />
                <p id={`${noteId}-hint`} className="flex min-w-0 flex-wrap justify-between gap-x-3 text-sm text-muted">
                  <span>For the revision history. Staff only.</span>
                  <CharCount value={note} max={SEND_NOTE_MAX} />
                </p>
              </div>
            </ConfirmAction>
          ) : null}

          <Button variant="secondary" onClick={() => setEditing(true)}>
            <PencilLine aria-hidden="true" />
            {editLabel}
          </Button>

          {canWithdraw ? (
            <div className="min-w-0 2xs:ml-auto">
              <ConfirmAction
                title={`Withdraw quotation ${quotation.quoteNumber}?`}
                description="The customer's link will say it was withdrawn and can no longer be accepted. The request moves back to In review, and a note appears in the conversation. You can revise and send it again later."
                confirmLabel="Withdraw"
                success="Quotation withdrawn"
                action={() => withdrawQuotation({ quotationId: quotation.id })}
                trigger={
                  <Button variant="destructive" fullWidth className="2xs:w-auto">
                    <Ban aria-hidden="true" />
                    Withdraw
                  </Button>
                }
              />
            </div>
          ) : null}
        </div>
      ) : null}

      {editing && !locked ? (
        <div className="grid min-w-0 gap-4 border-t border-line pt-5">
          <h3 className="text-title">{quotation === null ? "Prepare a quotation" : status === "DRAFT" ? "Edit the draft" : `Revise ${quotation.quoteNumber}`}</h3>
          {revising ? (
            <Alert tone="warning" title="Editing a sent quotation">
              Saving puts it back into draft. Until you send version {quotation.nextVersion}, the customer&apos;s link shows &ldquo;We are updating this quotation&rdquo; and cannot be accepted.
            </Alert>
          ) : quotation === null ? (
            <p className="text-sm text-cocoa">Saving keeps a draft. Nothing reaches the customer until you send it.</p>
          ) : null}
          <QuotationBuilder inquiryId={inquiryId} defaults={defaults} tax={tax} depositPercent={depositPercent} today={today} mode={mode} onCancel={quotation === null ? undefined : () => setEditing(false)} />
        </div>
      ) : null}
    </div>
  );
}
