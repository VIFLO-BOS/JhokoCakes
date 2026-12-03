import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentUserFresh } from "@/server/auth/session";
import type { SearchParams } from "@/modules/analytics/params";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { AuthHeading } from "@/components/auth/auth-heading";
import { TwoFactorForm } from "@/components/auth/two-factor-form";
import { destinationFor, readNext } from "../../destination";

export const metadata: Metadata = { title: "Two-step verification", robots: { index: false, follow: false } };

/** The second step for accounts with two-step verification on. Better Auth's short-lived cookie identifies the pending sign-in. */
export default async function VerifySignInPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const next = readNext(await searchParams);
  const user = await getCurrentUserFresh();
  if (user) redirect(await destinationFor(user, next));

  const pending = (await cookies()).getAll().some((cookie) => cookie.name.endsWith("jhoko.two_factor"));
  const loginHref = `/login${next ? `?next=${encodeURIComponent(next)}` : ""}`;

  return (
    <>
      <AuthHeading eyebrow="Two-step verification" title={pending ? "Enter your code" : "Sign in first"}>
        {pending ? <p>Your account has a second step at sign-in. Open your authenticator app and enter the code it shows for Jhoko Cakes.</p> : null}
      </AuthHeading>
      {pending ? (
        <TwoFactorForm next={next} />
      ) : (
        <Alert
          tone="info"
          title="Start by signing in"
          action={
            <Button asChild>
              <Link href={loginHref}>Go to sign in</Link>
            </Button>
          }
        >
          This step comes after your email address and password. If you have already entered them, the step timed out after ten minutes; please sign in again.
        </Alert>
      )}
    </>
  );
}
