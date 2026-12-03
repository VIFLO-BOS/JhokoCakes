"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FallbackScreen } from "@/components/shop/fallback-screen";

/**
 * Last-resort boundary for errors a section did not handle itself. It never shows the error's
 * message or stack: only the opaque digest, which matches the server's log entry.
 */
export default function RootError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  // Fetch the page again from the server, then re-render it.
  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });

  return (
    <FallbackScreen eyebrow="Something went wrong" title="We could not load this page" description="Something on our side stopped this page from loading. Please try again; if it keeps happening, the rest of the site is still open." reference={error.digest}>
      <div className="flex w-full flex-col items-stretch gap-3 xs:w-auto xs:flex-row xs:items-center">
        <Button size="lg" onClick={retry} loading={pending}>
          <RotateCw aria-hidden="true" />
          Try again
        </Button>
        <Button asChild variant="secondary" size="lg">
          <Link href="/">Back to the homepage</Link>
        </Button>
        <Button asChild variant="secondary" size="lg">
          <Link href="/shop">Browse the shop</Link>
        </Button>
      </div>
    </FallbackScreen>
  );
}
