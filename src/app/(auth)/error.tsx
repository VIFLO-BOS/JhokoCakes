"use client";

import { TriangleAlert } from "lucide-react";
import { AuthHeading } from "@/components/auth/auth-heading";
import { AuthButton, AuthFooter, AuthLink } from "@/components/auth/auth-parts";

/** Shown when a sign-in page cannot load (for example, the database is unreachable). */
export default function AuthError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <>
      <AuthHeading title="We could not load this page" />
      <div role="alert" className="mb-5 flex min-w-0 gap-3 rounded-control border border-danger/25 bg-danger-soft p-3.5 text-fg">
        <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-danger" />
        <p className="min-w-0 break-anywhere">Signing in is not working right now. Please try again in a moment.</p>
      </div>
      <AuthButton onClick={reset}>Try again</AuthButton>
      <AuthFooter>
        <p>
          <AuthLink href="/">Back to the shop</AuthLink>
        </p>
      </AuthFooter>
    </>
  );
}
