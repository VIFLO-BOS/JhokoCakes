"use client";

import { RouteError } from "@/components/checkout/route-error";

export default function QuoteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError error={error} reset={reset} title="We could not load your quotation" description="Something went wrong on our side. Your quotation is safe. Please try again in a moment." />;
}
