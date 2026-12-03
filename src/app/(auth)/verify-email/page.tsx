import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUserFresh } from "@/server/auth/session";
import { isStaffRole } from "@/server/auth/permissions";
import type { SearchParams } from "@/modules/analytics/params";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { AuthHeading } from "@/components/auth/auth-heading";
import { ResendVerification, VerifiedPanel } from "@/components/auth/verify-email-panels";
import { destinationFor, readNext, readParam } from "../destination";

export const metadata: Metadata = { title: "Confirm your email address", robots: { index: false, follow: false } };

/**
 * Where the verification link lands. Better Auth's `/api/auth/verify-email` confirms the address,
 * signs the person in and sends them here; a bad link arrives with `?error=TOKEN_EXPIRED` or
 * `?error=INVALID_TOKEN`. Registration also lands here (`?welcome=1`) with the email just sent.
 */
export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const next = readNext(params);
  const error = readParam(params, "error");
  const welcome = readParam(params, "welcome") === "1";
  const phoneUnsaved = readParam(params, "phone") === "unsaved";
  const user = await getCurrentUserFresh();

  if (user?.emailVerified) {
    const destination = await destinationFor(user, next);
    return (
      <>
        <AuthHeading eyebrow="All set" title="Email address confirmed" />
        <VerifiedPanel continueHref={destination} continueLabel={isStaffRole(user.role) ? "Go to the dashboard" : destination === "/account" ? "Go to my account" : "Continue"} />
      </>
    );
  }

  const linkProblem = error ? (error === "TOKEN_EXPIRED" ? "This confirmation link has expired. Links work for 24 hours." : "This confirmation link is not valid. It may have been copied only in part, or replaced by a newer one.") : null;

  if (!user) {
    const loginHref = `/login?next=${encodeURIComponent("/verify-email")}`;
    return (
      <>
        <AuthHeading eyebrow="Account help" title={linkProblem ? "That link did not work" : "Confirm your email address"}>
          <p>{linkProblem ?? "Open the link in the email we sent when you created your account."} Sign in and we will send you a new link.</p>
        </AuthHeading>
        <Button asChild size="lg" className="w-full xs:w-auto">
          <Link href={loginHref}>Sign in</Link>
        </Button>
      </>
    );
  }

  const destination = await destinationFor(user, next);
  const firstName = user.name.trim().split(/\s+/)[0] || "there";

  return (
    <>
      <AuthHeading eyebrow={welcome ? "Account created" : "One more step"} title={linkProblem ? "That link did not work" : welcome ? `Welcome, ${firstName}` : "Confirm your email address"}>
        {linkProblem ? (
          <p>{linkProblem} Send yourself a new one below.</p>
        ) : (
          <p>
            {welcome ? "Your account is ready and you are signed in. " : ""}We have sent a link to <strong className="font-semibold break-anywhere text-espresso">{user.email}</strong>. Open it to confirm your
            address.
          </p>
        )}
      </AuthHeading>
      <div className="grid min-w-0 gap-5">
        {phoneUnsaved ? (
          <Alert tone="warning">We could not save your phone number just now. You can add it from your account&rsquo;s profile page.</Alert>
        ) : null}
        <p className="text-sm text-cocoa">
          You can shop while you wait. Confirming your address keeps your account secure and lets us add any orders you placed as a guest with this email.
        </p>
        <ResendVerification email={user.email} continueHref={destination} />
      </div>
    </>
  );
}
