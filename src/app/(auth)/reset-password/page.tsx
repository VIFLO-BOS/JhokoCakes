import type { Metadata } from "next";
import Link from "next/link";
import type { SearchParams } from "@/modules/analytics/params";
import { AuthHeading } from "@/components/auth/auth-heading";
import { ExpiredLink, ResetPasswordForm } from "@/components/auth/reset-password-form";
import { readParam } from "../destination";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false, follow: false }, referrer: "no-referrer" };

/**
 * Where the emailed reset (or staff invitation) link lands. Better Auth's `/api/auth/reset-password/:token`
 * checks the token first and sends the browser here with `?token=…`, or with `?error=INVALID_TOKEN`
 * when it has expired or been used. `invite=1` marks a staff invitation.
 */
export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const token = readParam(params, "token");
  const error = readParam(params, "error");
  const invite = readParam(params, "invite") === "1";
  const usable = !error && /^[A-Za-z0-9_-]{8,200}$/.test(token);

  return (
    <>
      <AuthHeading eyebrow={invite ? "Welcome to the team" : "Account help"} title={invite ? "Set your password" : "Choose a new password"}>
        {usable ? <p>{invite ? "Choose the password you will use to sign in to the Jhoko Cakes dashboard." : "Choose a new password for your account. You will then be signed out everywhere and can sign in again."}</p> : null}
      </AuthHeading>
      {usable ? <ResetPasswordForm token={token} invite={invite} /> : <ExpiredLink invite={invite} />}
      <p className="mt-8 border-t border-line pt-6 text-sm text-cocoa">
        <Link href="/login" className="font-semibold text-espresso underline underline-offset-4">
          Back to sign in
        </Link>
      </p>
    </>
  );
}
