"use client";

import { RouteError } from "@/components/checkout/route-error";

export default function UnsubscribeError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError error={error} reset={reset} title="This page did not load" description="Something went wrong on our side. Please try again in a moment, or contact us and we will remove your address." />;
}
