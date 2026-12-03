"use client";

import Link from "next/link";
import { RotateCw, TriangleAlert } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { StatusPage } from "@/components/checkout/status-hero";

/**
 * What an `error.tsx` boundary shows on the purchase, tracking and custom order pages: the page's
 * `h1`, a plain explanation, and a way to try again. Nothing about the failure is shown to the visitor.
 */
export function RouteError({
  error,
  reset,
  title = "This page did not load",
  description = "Something went wrong on our side. Your order and any payment are safe. Please try again in a moment.",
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
    <StatusPage
      tone="danger"
      icon={<TriangleAlert />}
      title={title}
      actions={
        <>
          <Button onClick={reset} size="lg">
            <RotateCw aria-hidden />
            Try again
          </Button>
          <Button asChild variant="secondary" size="lg">
            <Link href="/contact">Contact us</Link>
          </Button>
        </>
      }
    >
      <p>{description}</p>
      {error.digest ? <p className="mt-2 text-sm text-muted">Reference: {error.digest}</p> : null}
    </StatusPage>
  );
}
