"use client";

import { RouteError } from "@/components/checkout/route-error";

export default function PayError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError error={error} reset={reset} title="We could not load this payment page" description="Something went wrong on our side. Nothing has been charged. Please try again in a moment." />;
}
