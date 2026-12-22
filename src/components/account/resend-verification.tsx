"use client";

import { MailWarning } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { authClient } from "@/lib/auth-client";
import { authErrorMessage, NETWORK_ERROR } from "@/components/auth/auth-errors";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

const RESEND_WAIT_SECONDS = 60;

/** Sends the confirmation link again to the signed-in account's own address. */
export function ResendVerificationButton({ email, className }: { email: string; className?: string }) {
  const router = useRouter();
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
            router.refresh();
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
    <div className={className}>
      <Button variant="secondary" size="sm" className="min-h-11" loading={pending} disabled={wait > 0} onClick={resend}>
        {wait > 0 ? `Send again in ${wait}s` : "Send the link again"}
      </Button>
      {status ? (
        <p role={status.tone === "danger" ? "alert" : "status"} className={status.tone === "danger" ? "mt-2 text-sm font-medium break-anywhere text-danger" : "mt-2 text-sm break-anywhere text-success"}>
          {status.text}
        </p>
      ) : null}
    </div>
  );
}

/** The notice an unconfirmed account sees: why confirming matters, and a way to get a new link. */
export function VerifyEmailNotice({ email, className }: { email: string; className?: string }) {
  return (
    <Alert tone="warning" icon={<MailWarning aria-hidden="true" className="size-5" />} title="Please confirm your email address" className={className} action={<ResendVerificationButton email={email} />}>
      We sent a link to <strong className="font-semibold">{email}</strong>. Confirming it keeps your account secure and lets us add any orders you placed as a guest with this address.
    </Alert>
  );
}
