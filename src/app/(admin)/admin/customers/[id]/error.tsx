"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ErrorState } from "@/components/data/error-state";

/** A customer page that failed to load. The details stay on the server; staff can retry or go back to the list. */
export default function CustomerError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="grid min-w-0 gap-4">
      <h1 className="text-h2">Customer</h1>
      <ErrorState title="This customer could not be loaded" description="Something went wrong on our side. Try again in a moment." retry={reset} />
      <Link href="/admin/customers" className="inline-flex min-h-11 w-fit items-center text-sm font-medium text-espresso underline decoration-line-strong underline-offset-4 hover:decoration-espresso">
        Back to all customers
      </Link>
    </div>
  );
}
