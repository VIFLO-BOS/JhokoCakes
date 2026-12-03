"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Error screen for a storefront page, shown inside the site's navigation and footer.
 * It never shows the error's message: only the opaque digest that matches the server log.
 */
export function SegmentError({ error, reset, title = "We could not load the menu" }: { error: Error & { digest?: string }; reset: () => void; title?: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  // Fetch the page again from the server, then re-render it.
  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });

  return (
    <section aria-labelledby="segment-error" className="container-narrow section-y flex flex-col items-center text-center">
      <p className="text-eyebrow text-champagne-ink">Something went wrong</p>
      <h1 id="segment-error" className="text-h1 mt-4 text-espresso">
        {title}
      </h1>
      <p className="text-body-lg mt-5 max-w-[48ch] text-cocoa">Something on our side stopped this page from loading. Please try again in a moment.</p>
      <div className="mt-8 flex w-full flex-col items-stretch gap-3 xs:w-auto xs:flex-row xs:items-center">
        <Button size="lg" onClick={retry} loading={pending}>
          <RotateCw aria-hidden="true" />
          Try again
        </Button>
        <Button asChild variant="secondary" size="lg">
          <Link href="/">Back to the homepage</Link>
        </Button>
      </div>
      {error.digest ? (
        <p className="mt-6 text-sm text-muted break-anywhere">
          If you contact us about this, quote reference <span className="font-mono text-cocoa">{error.digest}</span>.
        </p>
      ) : null}
    </section>
  );
}
