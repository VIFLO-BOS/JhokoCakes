"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { StatusScreen } from "@/components/content/parts";
import { MotionRoot } from "@/components/motion/reveal";
import { PillButton, PillLink } from "@/components/noir/pill-button";

/**
 * The error screen of a content or custom-order page, inside the site's navigation and footer.
 * It never shows the error's message: only the opaque digest that matches the server log.
 */
export function ContentError({
  error,
  reset,
  title = "We could not load this page",
  description = "Something on our side stopped this page from loading. Please try again in a moment.",
}: {
  error: Error & { digest?: string };
  reset: () => void;
  title?: string;
  description?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  // Fetch the page again from the server, then re-render it.
  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });

  return (
    <MotionRoot>
      <StatusScreen
        headingId="content-error"
        tag="Something went wrong"
        title={title}
        actions={
          <>
            <PillButton onClick={retry} disabled={pending} aria-busy={pending || undefined} arrow={false}>
              {pending ? "Trying again" : "Try again"}
            </PillButton>
            <PillLink href="/" variant="ghost">
              Back to the home page
            </PillLink>
          </>
        }
      >
        <p>{description}</p>
        {error.digest ? (
          <p className="text-base text-fg-60">
            If you contact us about this, quote reference <span className="font-mono break-anywhere text-fg-80">{error.digest}</span>.
          </p>
        ) : null}
      </StatusScreen>
    </MotionRoot>
  );
}
