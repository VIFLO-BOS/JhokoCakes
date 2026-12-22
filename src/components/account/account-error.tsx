"use client";

import Link from "next/link";
import { RotateCw, TriangleAlert } from "lucide-react";
import { useEffect } from "react";
import { ACCOUNT_PANEL, AccountHeader } from "@/components/account/account-header";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * What an account page's `error.tsx` shows inside the account layout: the page's one `h1`, a plain
 * explanation, and a way to try again. Nothing about the failure itself is shown.
 */
export function AccountError({
  error,
  reset,
  title = "This page did not load",
  description = "Something went wrong on our side. Your orders, payments and details are safe. Please try again in a moment.",
}: {
  error: Error & { digest?: string };
  reset: () => void;
  title?: string;
  description?: string;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="min-w-0">
      <AccountHeader title={title} />
      <div className={cn(ACCOUNT_PANEL, "flex flex-col items-start gap-4")}>
        <span aria-hidden className="grid size-12 place-items-center rounded-full border border-hair-10 bg-danger-soft text-danger">
          <TriangleAlert className="size-5" />
        </span>
        <p className="max-w-[60ch] text-fg-80">{description}</p>
        {error.digest ? <p className="text-sm break-anywhere text-fg-60">Reference: {error.digest}</p> : null}
        <div className="flex w-full flex-col gap-2 xs:w-auto xs:flex-row xs:flex-wrap">
          <Button onClick={reset}>
            <RotateCw aria-hidden />
            Try again
          </Button>
          <Button asChild variant="secondary">
            <Link href="/contact">Contact us</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
