"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { PillButton } from "@/components/noir/pill-button";
import { Spinner } from "@/components/ui/spinner";

const INTERVAL_MS = 5000;
const MAX_CHECKS = 12;

/**
 * Re-checks a payment that is still in progress: reloads the page's server data every five seconds
 * for up to a minute (the page asks the payment provider each time), and on request.
 */
export function PaymentPoller({ auto }: { auto: boolean }) {
  const router = useRouter();
  const [checks, setChecks] = useState(0);
  const [pending, start] = useTransition();
  const polling = auto && checks < MAX_CHECKS;

  useEffect(() => {
    if (!polling) return;
    const timer = window.setTimeout(() => {
      setChecks((count) => count + 1);
      start(() => router.refresh());
    }, INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [polling, checks, router]);

  const checkNow = () => {
    setChecks(0);
    start(() => router.refresh());
  };

  const button = (
    <PillButton variant="ghost" onClick={checkNow} disabled={pending} aria-busy={pending || undefined}>
      {pending ? "Checking…" : "I have paid, check again"}
    </PillButton>
  );
  if (!auto) return button;

  return (
    <div className="flex flex-col items-stretch gap-3 xs:items-start">
      <p role="status" className="flex items-center gap-2 text-[0.9375rem] text-fg-80">
        {pending ? (
          <>
            <Spinner className="size-4" label="Checking" />
            Checking with the payment service…
          </>
        ) : polling ? (
          "This page checks again every few seconds."
        ) : (
          "Still waiting. If you have paid, we will email you as soon as it arrives; you can close this page."
        )}
      </p>
      {button}
    </div>
  );
}
