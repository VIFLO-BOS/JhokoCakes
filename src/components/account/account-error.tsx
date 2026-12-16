"use client";

import Link from "next/link";
import { RotateCw, TriangleAlert } from "lucide-react";
import { useEffect } from "react";
import { PageHeader } from "@/components/data/page-header";
import { Button } from "@/components/ui/button";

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
      <PageHeader title={title} />
      <div className="flex min-w-0 flex-col items-start gap-4 rounded-card bg-white p-4 shadow-card 2xs:p-5 sm:p-7">
        <span aria-hidden className="grid size-12 place-items-center rounded-full bg-danger-soft text-danger">
          <TriangleAlert className="size-5" />
        </span>
        <p className="max-w-[60ch] text-cocoa">{description}</p>
        {error.digest ? <p className="text-sm break-anywhere text-muted">Reference: {error.digest}</p> : null}
        <div className="flex w-full flex-col gap-2 2xs:w-auto 2xs:flex-row 2xs:flex-wrap">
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
