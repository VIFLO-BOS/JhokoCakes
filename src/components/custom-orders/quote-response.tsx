"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { formatMoney } from "@/lib/money";
import { acceptQuote, declineQuote } from "@/modules/custom-orders/actions";
import { ArrowButton } from "@/components/brand/arrow-button";
import { FitLabel } from "@/components/checkout/fit-label";
import { ConfirmDialog } from "@/components/data/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toaster";

/** Codes meaning the quotation changed under the customer: reload the page to show where it now stands. */
const CHANGED = new Set(["quotation_outdated", "quotation_closed", "quotation_expired", "not_found"]);

/**
 * Accepting or declining a quotation from its private link. Only the link token is sent: the
 * server checks the version and validity again, and accepting twice still makes one order.
 */
export function QuoteResponse({ token, quoteNumber, total, deposit }: { token: string; quoteNumber: string; total: number; deposit: number }) {
  const router = useRouter();
  const id = useId();
  const [reason, setReason] = useState("");
  const full = deposit >= total;

  const accept = async () => {
    const result = await acceptQuote({ token });
    if (!result.ok) {
      toast.error(result.message);
      if (CHANGED.has(result.code)) router.refresh();
      return false;
    }
    toast.success(`Order ${result.data.orderNumber} created. Taking you to payment…`);
    router.push(result.data.payPath);
  };

  const decline = async () => {
    const result = await declineQuote({ token, reason });
    if (!result.ok) {
      toast.error(result.message);
      if (CHANGED.has(result.code)) router.refresh();
      return false;
    }
    toast.success("Thank you for letting us know.");
    router.refresh();
    // The response panel goes away: bring the page's new headline into view.
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <ConfirmDialog
        trigger={
          <ArrowButton size="lg" fullWidth>
            <FitLabel short="Accept quote" full={full ? "Accept and pay" : "Accept and pay the deposit"} />
          </ArrowButton>
        }
        title={`Accept quotation ${quoteNumber}?`}
        description={
          full
            ? `We will create your order for ${formatMoney(total)} and take you to pay it. Your date is secured once payment arrives.`
            : `We will create your order for ${formatMoney(total)} and take you to pay the deposit of ${formatMoney(deposit)}. Your date is secured once the deposit arrives.`
        }
        confirmLabel="Accept quotation"
        onConfirm={accept}
      />
      <ConfirmDialog
        trigger={
          <Button variant="ghost" size="lg" fullWidth>
            Decline
          </Button>
        }
        title="Decline this quotation?"
        description="We will let our team know. You can still message us about your request afterwards."
        confirmLabel="Decline quotation"
        tone="danger"
        onConfirm={decline}
      >
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <Label htmlFor={`${id}-reason`}>Would you tell us why?</Label>
            <span className="text-xs text-muted">Optional</span>
          </div>
          <Textarea id={`${id}-reason`} rows={3} maxLength={600} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="For example: the price is above my budget" aria-describedby={`${id}-reason-hint`} />
          <p id={`${id}-reason-hint`} className="text-sm text-muted">
            It helps us improve. Up to 600 characters.
          </p>
        </div>
      </ConfirmDialog>
    </div>
  );
}
