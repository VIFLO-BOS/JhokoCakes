"use client";

import { CircleCheck } from "lucide-react";
import { useState, useTransition } from "react";
import { subscribe } from "@/modules/content/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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
    <div className="flex min-w-0 flex-col gap-4">
      {state === "ready" ? (
        <Button size="lg" onClick={unsubscribe} loading={pending} className="w-full 2xs:w-auto 2xs:self-start">
          Unsubscribe
        </Button>
      ) : (
        <div role="status" className="flex min-w-0 flex-col gap-4">
          <p className="flex items-start gap-2.5 rounded-control bg-success-soft px-4 py-3 font-medium text-success">
            <CircleCheck className="mt-0.5 size-5 shrink-0" aria-hidden />
            <span className="min-w-0">{state === "unsubscribed" ? "You are unsubscribed. We will not send you any more newsletters." : "Welcome back. You are subscribed again."}</span>
          </p>
          {state === "unsubscribed" ? (
            <Button variant="secondary" onClick={resubscribe} loading={pending} className="w-full 2xs:w-auto 2xs:self-start">
              Unsubscribed by mistake? Subscribe again
            </Button>
          ) : null}
        </div>
      )}
      {error ? (
        <Alert tone="danger" role="alert">
          {error}
        </Alert>
      ) : null}
    </div>
  );
}
