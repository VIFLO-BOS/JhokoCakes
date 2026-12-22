import type { Metadata } from "next";
import Link from "next/link";
import type { SearchParams } from "@/modules/analytics/params";
import { AuthHeading } from "@/components/auth/auth-heading";
import { AuthFooter, AuthLink } from "@/components/auth/auth-parts";
import { RegisterForm } from "@/components/auth/register-form";
import { readNext, readParam, redirectIfSignedIn } from "../destination";

export const metadata: Metadata = { title: "Create an account", robots: { index: false, follow: true } };

/** Links inside the small print: part of the sentence, so they keep its line height. */
const INLINE_LINK = "underline decoration-hair-35 underline-offset-4 transition-colors duration-200 hover:text-gold-bright hover:decoration-gold-bright";

export default async function RegisterPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const next = readNext(params);
  await redirectIfSignedIn(next);
  const email = readParam(params, "email");

  return (
    <>
      <AuthHeading eyebrow="New account" title="Create an account">
        <p>Save your addresses, follow every order and keep a wishlist of the items you want.</p>
      </AuthHeading>
      <RegisterForm next={next} defaultEmail={email.includes("@") ? email.slice(0, 254) : ""} />
      <p className="mt-5 text-sm leading-normal text-fg-60">
        By creating an account you agree to our{" "}
        <Link href="/terms" className={INLINE_LINK}>
          terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className={INLINE_LINK}>
          privacy policy
        </Link>
        .
      </p>
      <AuthFooter>
        <p>
          Already have an account? <AuthLink href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"}>Sign in</AuthLink>
        </p>
      </AuthFooter>
    </>
  );
}
