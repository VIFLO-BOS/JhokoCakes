"use client";

import { RouteError } from "@/components/checkout/route-error";

export default function CustomRequestError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError error={error} reset={reset} title="We could not load your request" description="Something went wrong on our side. Your request and messages are safe. Please try again in a moment." />;
}
