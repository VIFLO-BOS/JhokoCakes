"use client";

import Link from "next/link";
import { ErrorState } from "@/components/data/error-state";
import { AuthHeading } from "@/components/auth/auth-heading";

/** Shown when a sign-in page cannot load (for example, the database is unreachable). */
export default function AuthError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <>
      <AuthHeading title="We could not load this page" />
      <ErrorState title="Something went wrong" description="Signing in is not working just now. Please try again in a moment." retry={reset} />
      <p className="mt-6 text-sm text-cocoa">
        <Link href="/" className="font-semibold text-espresso underline underline-offset-4">
          Back to the shop
        </Link>
      </p>
    </>
  );
}
