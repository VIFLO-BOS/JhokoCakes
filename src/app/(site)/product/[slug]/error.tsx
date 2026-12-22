"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { PillButton, PillLink } from "@/components/noir/pill-button";
import { TagPill } from "@/components/noir/tag-pill";

/**
 * Shown inside the site's navigation and footer when a product page fails to load.
 * It never shows the error's message: only the opaque digest that matches the server log.
 */
export default function ProductError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  // Fetch the page again from the server, then re-render it.
  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });

  return (
    <section aria-labelledby="product-error" className="container-site-narrow flex flex-col items-center pt-16 pb-24 text-center min-[50.625rem]:pt-24 min-[50.625rem]:pb-32">
      <TagPill>Something went wrong</TagPill>
      <h1 id="product-error" className="mt-8 max-w-[46rem] text-section text-fg">
        We could not load this product
      </h1>
      <p className="mt-10 max-w-[30.25rem] text-lead text-fg-60">Something on our side stopped this page from loading. Please try again in a moment.</p>
      <div className="mt-10 flex w-full flex-col items-stretch justify-center gap-3 xs:w-auto xs:flex-row xs:items-center">
        <PillButton onClick={retry} disabled={pending} aria-busy={pending || undefined} arrow={false}>
          {pending ? "Trying again…" : "Try again"}
        </PillButton>
        <PillLink href="/shop" variant="outline">
          Back to the menu
        </PillLink>
      </div>
      {error.digest ? (
        <p className="mt-8 max-w-full text-sm break-anywhere text-fg-60">
          If you contact us about this, quote reference <span className="font-mono text-fg-80">{error.digest}</span>.
        </p>
      ) : null}
    </section>
  );
}
