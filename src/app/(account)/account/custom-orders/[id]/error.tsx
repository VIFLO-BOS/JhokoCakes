"use client";

import { AccountError } from "@/components/account/account-error";

export default function AccountRequestError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <AccountError error={error} reset={reset} title="We could not load your request" description="Something went wrong on our side. Your request and messages are safe. Please try again in a moment." />;
}
