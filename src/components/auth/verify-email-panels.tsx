"use client";

import { MailCheck, PackageCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { authClient } from "@/lib/auth-client";
import { claimGuestOrders } from "@/modules/account/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { authErrorMessage, NETWORK_ERROR } from "@/components/auth/auth-errors";

const RESEND_WAIT_SECONDS = 60;

/** Sends the verification email again to the signed-in account's own address. */
export function ResendVerification({ email, continueHref }: { email: string; continueHref: string }) {
  const [pending, start] = useTransition();
  const [status, setStatus] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = window.setTimeout(() => setWait((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  const resend = () =>
    start(async () => {
      try {
        const { error } = await authClient.sendVerificationEmail({ email, callbackURL: "/verify-email" });
        if (error) {
          if (error.code === "EMAIL_ALREADY_VERIFIED") {
            window.location.reload();
            return;
          }
          setStatus({ tone: "danger", text: authErrorMessage(error) });
          return;
        }
        setStatus({ tone: "success", text: `We have sent a new link to ${email}. It works for 24 hours.` });
        setWait(RESEND_WAIT_SECONDS);
      } catch {
        setStatus({ tone: "danger", text: NETWORK_ERROR });
      }
    });

  return (
    <div className="grid min-w-0 gap-4">
      {status ? (
        <Alert tone={status.tone} role={status.tone === "danger" ? "alert" : "status"}>
          {status.text}
        </Alert>
      ) : null}
      <div className="flex flex-col gap-2 xs:flex-row xs:flex-wrap">
        <Button asChild size="lg">
          <Link href={continueHref}>Continue</Link>
        </Button>
        <Button variant="secondary" size="lg" loading={pending} disabled={wait > 0} onClick={resend}>
          {wait > 0 ? `Send again in ${wait}s` : "Send the link again"}
        </Button>
      </div>
    </div>
  );
}

/**
 * Shown once the address is confirmed. Attaches earlier guest orders placed with this email
 * (ARCHITECTURE §12.3); the action re-reads the verified state from the database.
 */
export function VerifiedPanel({ continueHref, continueLabel }: { continueHref: string; continueLabel: string }) {
  const started = useRef(false);
  const [attached, setAttached] = useState<number | null>(null);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    claimGuestOrders()
      .then((result) => setAttached(result.ok && result.data.verified ? result.data.attached : 0))
      .catch(() => setAttached(0));
  }, []);

  return (
    <div className="grid min-w-0 gap-5">
      <Alert tone="success" role="status" icon={<MailCheck aria-hidden="true" className="size-5" />} title="Thank you, your email address is confirmed">
        We will use it for order confirmations, delivery updates and password resets.
      </Alert>
      {attached && attached > 0 ? (
        <Alert tone="info" role="status" icon={<PackageCheck aria-hidden="true" className="size-5" />}>
          We found {attached === 1 ? "an earlier order" : `${attached} earlier orders`} placed with this email address and added {attached === 1 ? "it" : "them"} to your account.
        </Alert>
      ) : null}
      <div>
        <Button asChild size="lg" className="w-full xs:w-auto">
          <Link href={continueHref}>{continueLabel}</Link>
        </Button>
      </div>
    </div>
  );
}
