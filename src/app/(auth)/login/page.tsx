import type { Metadata } from "next";
import Link from "next/link";
import type { SearchParams } from "@/modules/analytics/params";
import { Alert } from "@/components/ui/alert";
import { AuthHeading } from "@/components/auth/auth-heading";
import { LoginForm } from "@/components/auth/login-form";
import { readNext, readParam, redirectIfSignedIn } from "../destination";

export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: true } };

const NOTICES: Record<string, { tone: "success" | "info"; text: string }> = {
  reset: { tone: "success", text: "Your password has been changed and you were signed out everywhere. Sign in with your new password." },
  "password-set": { tone: "success", text: "Your password is set. Sign in to open the dashboard." },
  timeout: { tone: "info", text: "Your sign-in timed out before the second step. Please sign in again." },
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const next = readNext(params);
  await redirectIfSignedIn(next);

  const notice = NOTICES[readParam(params, "notice")];
  const email = readParam(params, "email");
  const withNext = (path: string) => (next ? `${path}?next=${encodeURIComponent(next)}` : path);

  return (
    <>
      <AuthHeading eyebrow="Welcome back" title="Sign in">
        <p>Track your orders, keep your addresses and check out faster.</p>
      </AuthHeading>
      {notice ? (
        <Alert tone={notice.tone} role="status" className="mb-6">
          {notice.text}
        </Alert>
      ) : null}
      <LoginForm next={next} defaultEmail={email.includes("@") ? email : ""} />
      <div className="mt-8 grid gap-2 border-t border-line pt-6 text-sm text-cocoa">
        <p>
          New to Jhoko Cakes?{" "}
          <Link href={withNext("/register")} className="font-semibold text-espresso underline underline-offset-4">
            Create an account
          </Link>
        </p>
        <p>
          Ordered without an account?{" "}
          <Link href="/track-order" className="font-semibold text-espresso underline underline-offset-4">
            Track an order
          </Link>
        </p>
      </div>
    </>
  );
}
