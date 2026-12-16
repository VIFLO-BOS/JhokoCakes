"use client";

import { useEffect } from "react";
import { ErrorState } from "@/components/data/error-state";

/** The customer list failed to load. Details stay on the server; staff can retry. */
export default function CustomersError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="grid min-w-0 gap-4">
      <h1 className="text-h2">Customers</h1>
      <ErrorState title="Customers could not be loaded" description="Something went wrong on our side. Try again in a moment." retry={reset} />
    </div>
  );
}
