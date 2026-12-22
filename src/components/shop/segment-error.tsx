"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { PillButton, PillLink } from "@/components/noir/pill-button";
import { TagPill } from "@/components/noir/tag-pill";
import { TitleGlow } from "@/components/shop/shop-parts";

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
    <section aria-labelledby="segment-error" className="relative">
      <TitleGlow />
      <div className="relative container-site-narrow flex flex-col items-center pt-16 pb-8 text-center min-[50.625rem]:pt-24">
        <TagPill className="mb-8">Something went wrong</TagPill>
        <h1 id="segment-error" className="max-w-full text-section text-fg">
          {title}
        </h1>
        <p className="mt-10 max-w-[42rem] text-lead text-fg-60">Something on our side stopped this page from loading. Please try again in a moment.</p>
        <div className="mt-10 flex w-full flex-col items-stretch gap-3 xs:w-auto xs:flex-row xs:items-center">
          <PillButton onClick={retry} disabled={pending} aria-busy={pending || undefined} arrow={false}>
            {pending ? "Trying again" : "Try again"}
          </PillButton>
          <PillLink href="/" variant="outline">
            Back to the home page
          </PillLink>
        </div>
        {error.digest ? (
          <p className="mt-8 text-sm text-fg-60 break-anywhere">
            If you contact us about this, quote reference <span className="font-mono text-fg-80">{error.digest}</span>.
          </p>
        ) : null}
      </div>
    </section>
  );
}
