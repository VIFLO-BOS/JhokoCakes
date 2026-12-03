"use client";

import { RouteError } from "@/components/checkout/route-error";

export default function TrackOrderError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError error={error} reset={reset} title="We could not load your order" description="Something went wrong on our side. Your order is safe. Please try again in a moment." />;
}
