"use client";

import { Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { beginPayment } from "@/modules/orders/actions";
import { ArrowButton } from "@/components/brand/arrow-button";
import { Alert } from "@/components/ui/alert";
import { toast } from "@/components/ui/toaster";
import { FitLabel } from "@/components/checkout/fit-label";

/** Codes after which the page itself has changed (paid elsewhere, expired, cancelled): reload it. */
const STALE = new Set(["order_expired", "order_closed", "not_found"]);

/**
 * Opens the payment page for whatever the order owes next. Only the order id and the private link
 * token are sent: the server works out the amount from the order.
 */
export function PayButton({ orderId, token, label, shortLabel = "Pay now" }: { orderId: string; token: string | null; label: string; shortLabel?: string }) {
  const router = useRouter();
  const id = useId();
  const [pending, start] = useTransition();
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = pending || leaving;

  const pay = () => {
    setError(null);
    start(async () => {
      const result = await beginPayment({ orderId, token });
      if (!result.ok) {
        setError(result.message);
        toast.error(result.message);
        if (STALE.has(result.code)) router.refresh();
        return;
      }
      if (result.data.kind === "redirect") {
        setLeaving(true);
        window.location.assign(result.data.url);
        return;
      }
      toast.success("There is nothing left to pay on this order.");
      router.push(result.data.path);
    });
  };

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <ArrowButton size="lg" fullWidth onClick={pay} disabled={busy} aria-busy={busy || undefined} aria-describedby={`${id}-note`}>
        {busy ? <FitLabel short="Opening payment…" full="Opening secure payment…" /> : <FitLabel short={shortLabel} full={label} />}
      </ArrowButton>
      <p id={`${id}-note`} className="flex items-start gap-1.5 text-sm text-muted">
        <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        You will pay on Paystack&rsquo;s secure page, then come straight back here.
      </p>
      {error ? (
        <Alert tone="danger" role="alert">
          {error}
        </Alert>
      ) : null}
    </div>
  );
}
