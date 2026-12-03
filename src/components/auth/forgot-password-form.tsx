"use client";

import { MailCheck } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { authClient } from "@/lib/auth-client";
import { TextField } from "@/components/forms/field";
import { FormRootError, useZodForm } from "@/components/forms/form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { NETWORK_ERROR, RATE_LIMITED } from "@/components/auth/auth-errors";
import { forgotPasswordSchema } from "@/components/auth/schemas";

/**
 * Asks for a reset link. The answer is the same whether or not the address has an account
 * (ARCHITECTURE §19.1 #10); only a rate limit or a lost connection is reported differently.
 */
export function ForgotPasswordForm({ loginHref }: { loginHref: string }) {
  const [pending, start] = useTransition();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useZodForm(forgotPasswordSchema, { defaultValues: { email: "" } });

  const submit = form.handleSubmit((values) =>
    new Promise<void>((resolve) => {
      start(async () => {
        try {
          const { error } = await authClient.requestPasswordReset({ email: values.email, redirectTo: "/reset-password" });
          if (error?.status === 429) {
            form.setError("root", { type: "server", message: RATE_LIMITED });
            return;
          }
          if (error && !error.status) {
            form.setError("root", { type: "server", message: NETWORK_ERROR });
            return;
          }
          setSentTo(values.email);
        } catch {
          form.setError("root", { type: "server", message: NETWORK_ERROR });
        } finally {
          resolve();
        }
      });
    }),
  );

  if (sentTo) {
    return (
      <div className="grid min-w-0 gap-5">
        <Alert tone="success" role="status" icon={<MailCheck aria-hidden="true" className="size-5" />} title="Check your inbox">
          If <strong className="break-anywhere">{sentTo}</strong> has a Jhoko Cakes account, we have sent it a link to choose a new password. The link works for one hour.
        </Alert>
        <p className="text-sm text-cocoa">Nothing after a few minutes? Check your spam folder, or make sure you used the address you registered with.</p>
        <div className="flex flex-col gap-2 xs:flex-row">
          <Button asChild size="lg">
            <Link href={loginHref}>Back to sign in</Link>
          </Button>
          <Button
            variant="secondary"
            size="lg"
            onClick={() => {
              setSentTo(null);
              form.reset({ email: "" });
            }}
          >
            Use another address
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="grid min-w-0 gap-5">
      <TextField form={form} name="email" label="Email address" type="email" required autoComplete="email" inputMode="email" maxLength={254} autoFocus />
      <FormRootError form={form} />
      <Button type="submit" size="lg" fullWidth loading={pending}>
        Email me a reset link
      </Button>
    </form>
  );
}
