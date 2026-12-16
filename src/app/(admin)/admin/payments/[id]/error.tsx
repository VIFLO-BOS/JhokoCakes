"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ErrorState } from "@/components/data/error-state";

/** A payment page that failed to load. The details stay on the server; staff can retry or go back to the list. */
export default function PaymentError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="grid min-w-0 gap-4">
      <h1 className="text-h2">Payment</h1>
      <ErrorState title="This payment could not be loaded" description="Something went wrong on our side. Try again in a moment." retry={reset} />
      <Link href="/admin/payments" className="inline-flex min-h-11 w-fit items-center text-sm font-medium text-espresso underline decoration-line-strong underline-offset-4 hover:decoration-espresso">
        Back to all payments
      </Link>
    </div>
  );
}
