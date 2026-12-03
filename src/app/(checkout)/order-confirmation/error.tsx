"use client";

import { RouteError } from "@/components/checkout/route-error";

export default function OrderConfirmationError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError error={error} reset={reset} title="We could not load your order" description="Something went wrong while we checked your order. If you paid, your payment is safe and we will email you once it is confirmed. Please try again." />;
}
