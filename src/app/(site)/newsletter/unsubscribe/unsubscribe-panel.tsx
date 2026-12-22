"use client";

import { CircleAlert, CircleCheck } from "lucide-react";
import { useState, useTransition } from "react";
import { subscribe } from "@/modules/content/actions";
import { PillButton } from "@/components/noir/pill-button";
import { unsubscribeNewsletter } from "./actions";

/** The confirm button (nothing changes on a plain visit), then a way to undo it. */
export function UnsubscribePanel({ email, token }: { email: string; token: string }) {
  const [state, setState] = useState<"ready" | "unsubscribed" | "resubscribed">("ready");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const unsubscribe = () =>
    start(async () => {
      setError(null);
      const result = await unsubscribeNewsletter({ email, token });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setState("unsubscribed");
    });

  const resubscribe = () =>
    start(async () => {
      setError(null);
      const result = await subscribe({ email, source: "unsubscribe-page" });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setState("resubscribed");
    });

  return (
    <div className="flex min-w-0 flex-col items-center gap-5 text-center">
      {state === "ready" ? (
        <PillButton onClick={unsubscribe} disabled={pending} aria-busy={pending || undefined} arrow={false}>
          {pending ? "Unsubscribing" : "Unsubscribe"}
        </PillButton>
      ) : (
        <div role="status" className="flex min-w-0 flex-col items-center gap-5">
          <p className="flex items-start gap-2.5 rounded-xl border border-success/25 bg-success-soft px-4 py-3 text-left font-medium text-success">
            <CircleCheck className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <span className="min-w-0">{state === "unsubscribed" ? "You are unsubscribed. We will not send you any more newsletters." : "You are subscribed again."}</span>
          </p>
          {state === "unsubscribed" ? (
            <PillButton variant="outline" onClick={resubscribe} disabled={pending} aria-busy={pending || undefined}>
              {pending ? "Subscribing" : "Subscribe again"}
            </PillButton>
          ) : null}
        </div>
      )}
      {error ? (
        <p role="alert" className="flex items-start gap-2.5 rounded-xl border border-danger/25 bg-danger-soft px-4 py-3 text-left text-fg">
          <CircleAlert className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden="true" />
          <span className="min-w-0 break-anywhere">{error}</span>
        </p>
      ) : null}
    </div>
  );
}
