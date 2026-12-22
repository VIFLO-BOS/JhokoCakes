"use client";

import { RotateCw } from "lucide-react";
import { fontVariables } from "@/app/fonts";
import { FallbackScreen } from "@/components/shop/fallback-screen";
import "@/styles/globals.css";

/**
 * Shown only when the root layout itself fails, so it supplies its own <html> and <body>.
 * Plain anchors and a full reload are used on purpose: the app's router may be what broke.
 */
export default function GlobalError({ error }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en-NG" className={fontVariables}>
      <head>
        <title>Something went wrong | Jhoko Cakes</title>
        <meta name="robots" content="noindex" />
      </head>
      <body>
        <FallbackScreen eyebrow="Something went wrong" title="The site is having trouble" description="Something on our side stopped the site from loading. Please try again in a moment." reference={error.digest} places={false}>
          <div className="flex w-full flex-col items-stretch gap-3 xs:w-auto xs:flex-row xs:items-center">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex min-h-13 items-center justify-center gap-2 rounded-full bg-deep px-7 py-3 text-[0.9375rem] font-semibold text-ivory transition-colors duration-200 ease-brand hover:bg-espresso"
            >
              <RotateCw aria-hidden="true" className="size-[1.125rem]" />
              Try again
            </button>
            <a href="/" className="inline-flex min-h-13 items-center justify-center rounded-full border border-espresso px-7 py-3 text-[0.9375rem] font-semibold text-espresso transition-colors duration-200 ease-brand hover:bg-espresso hover:text-ivory">
              Back to the homepage
            </a>
          </div>
        </FallbackScreen>
      </body>
    </html>
  );
}
