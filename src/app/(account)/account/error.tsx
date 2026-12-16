"use client";

import { AccountError } from "@/components/account/account-error";

export default function AccountPageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <AccountError error={error} reset={reset} />;
}
