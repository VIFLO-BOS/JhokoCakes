import type { Metadata } from "next";
import Link from "next/link";
import type { SearchParams } from "@/modules/analytics/params";
import { AuthHeading } from "@/components/auth/auth-heading";
import { RegisterForm } from "@/components/auth/register-form";
import { readNext, readParam, redirectIfSignedIn } from "../destination";

export const metadata: Metadata = { title: "Create an account", robots: { index: false, follow: true } };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const next = readNext(params);
  await redirectIfSignedIn(next);
  const email = readParam(params, "email");

  return (
    <>
      <AuthHeading eyebrow="Join Jhoko Cakes" title="Create an account">
        <p>Save your addresses, follow every order and keep a wishlist of the cakes you love.</p>
      </AuthHeading>
      <RegisterForm next={next} defaultEmail={email.includes("@") ? email.slice(0, 254) : ""} />
      <p className="mt-5 text-sm text-muted">
        By creating an account you agree to our{" "}
        <Link href="/terms" className="text-espresso underline underline-offset-4">
          terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="text-espresso underline underline-offset-4">
          privacy policy
        </Link>
        .
      </p>
      <div className="mt-8 border-t border-line pt-6 text-sm text-cocoa">
        <p>
          Already have an account?{" "}
          <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="font-semibold text-espresso underline underline-offset-4">
            Sign in
          </Link>
        </p>
      </div>
    </>
  );
}
