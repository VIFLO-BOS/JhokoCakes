"use client";

import { AccountError } from "@/components/account/account-error";

export default function AccountOrderError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <AccountError error={error} reset={reset} title="We could not load this order" description="Something went wrong on our side. Your order and any payment are safe. Please try again in a moment." />;
}
