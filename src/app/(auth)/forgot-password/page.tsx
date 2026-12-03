import type { Metadata } from "next";
import Link from "next/link";
import type { SearchParams } from "@/modules/analytics/params";
import { AuthHeading } from "@/components/auth/auth-heading";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { readNext } from "../destination";

export const metadata: Metadata = { title: "Forgot your password", robots: { index: false, follow: true } };

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const next = readNext(await searchParams);
  const loginHref = next ? `/login?next=${encodeURIComponent(next)}` : "/login";

  return (
    <>
      <AuthHeading eyebrow="Account help" title="Forgot your password?">
        <p>Enter the email address you registered with and we will send you a link to choose a new one.</p>
      </AuthHeading>
      <ForgotPasswordForm loginHref={loginHref} />
      <p className="mt-8 border-t border-line pt-6 text-sm text-cocoa">
        Remembered it?{" "}
        <Link href={loginHref} className="font-semibold text-espresso underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </>
  );
}
