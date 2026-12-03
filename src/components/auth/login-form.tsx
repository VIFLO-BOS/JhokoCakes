"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { authClient } from "@/lib/auth-client";
import { CheckboxField, ControlledField, TextField } from "@/components/forms/field";
import { FormRootError, useZodForm } from "@/components/forms/form";
import { PasswordInput } from "@/components/forms/password-input";
import { Button } from "@/components/ui/button";
import { authErrorMessage, NETWORK_ERROR } from "@/components/auth/auth-errors";
import { continueAfterSignIn } from "@/components/auth/continue";
import { signInSchema } from "@/components/auth/schemas";

/** Email and password. Staff with two-step verification are taken to /login/verify by the auth client. */
export function LoginForm({ next, defaultEmail = "" }: { next: string | null; defaultEmail?: string }) {
  const [pending, start] = useTransition();
  const [leaving, setLeaving] = useState(false);
  const form = useZodForm(signInSchema, { defaultValues: { email: defaultEmail, password: "", rememberMe: true } });

  const submit = form.handleSubmit((values) =>
    new Promise<void>((resolve) => {
      start(async () => {
        try {
          const { data, error } = await authClient.signIn.email({ email: values.email, password: values.password, rememberMe: values.rememberMe });
          if (error) {
            form.setError("root", { type: "server", message: authErrorMessage(error) });
            form.setValue("password", "");
            form.setFocus("password");
            return;
          }
          setLeaving(true);
          // With two-step verification on, the auth client's redirect has already started.
          if (data && "twoFactorRedirect" in data && data.twoFactorRedirect) return;
          await continueAfterSignIn(next);
        } catch {
          setLeaving(false);
          form.setError("root", { type: "server", message: NETWORK_ERROR });
        } finally {
          resolve();
        }
      });
    }),
  );

  const busy = pending || leaving;

  return (
    <form onSubmit={submit} noValidate className="grid min-w-0 gap-5">
      <TextField form={form} name="email" label="Email address" type="email" required autoComplete="email" inputMode="email" maxLength={254} autoFocus={!defaultEmail} />
      <div className="grid min-w-0 gap-1">
        <ControlledField form={form} name="password" label="Password" required>
          {({ field, id, aria }) => (
            <PasswordInput id={id} autoComplete="current-password" maxLength={128} autoFocus={Boolean(defaultEmail)} {...aria} name={field.name} ref={field.ref} value={field.value ?? ""} onChange={field.onChange} onBlur={field.onBlur} />
          )}
        </ControlledField>
        <Link
          href={next ? `/forgot-password?next=${encodeURIComponent(next)}` : "/forgot-password"}
          className="inline-flex min-h-11 w-fit items-center self-end text-sm font-medium text-espresso underline decoration-line-strong underline-offset-4 hover:decoration-espresso"
        >
          Forgot your password?
        </Link>
      </div>
      <CheckboxField form={form} name="rememberMe" label="Keep me signed in on this device" />
      <FormRootError form={form} />
      <Button type="submit" size="lg" fullWidth loading={busy}>
        Sign in
      </Button>
    </form>
  );
}
