"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { authClient } from "@/lib/auth-client";
import { ControlledField } from "@/components/forms/field";
import { FormRootError, useZodForm } from "@/components/forms/form";
import { PasswordInput } from "@/components/forms/password-input";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { authErrorMessage, NETWORK_ERROR } from "@/components/auth/auth-errors";
import { PASSWORD_MIN, resetPasswordSchema } from "@/components/auth/schemas";

/**
 * Sets a new password with the token from the emailed link. Better Auth signs the account out
 * everywhere afterwards, so the next stop is the sign-in page.
 */
export function ResetPasswordForm({ token, invite }: { token: string; invite: boolean }) {
  const [pending, start] = useTransition();
  const [leaving, setLeaving] = useState(false);
  const [expired, setExpired] = useState(false);
  const form = useZodForm(resetPasswordSchema, { defaultValues: { password: "", confirm: "" } });

  const submit = form.handleSubmit((values) =>
    new Promise<void>((resolve) => {
      start(async () => {
        try {
          const { error } = await authClient.resetPassword({ newPassword: values.password, token });
          if (error) {
            if (error.code === "INVALID_TOKEN" || error.code === "USER_NOT_FOUND") {
              setExpired(true);
              return;
            }
            if (error.code === "PASSWORD_TOO_SHORT" || error.code === "PASSWORD_TOO_LONG") {
              form.setError("password", { type: "server", message: authErrorMessage(error) }, { shouldFocus: true });
              return;
            }
            form.setError("root", { type: "server", message: authErrorMessage(error) });
            return;
          }
          setLeaving(true);
          window.location.assign(invite ? "/login?notice=password-set&next=%2Fadmin" : "/login?notice=reset");
        } catch {
          setLeaving(false);
          form.setError("root", { type: "server", message: NETWORK_ERROR });
        } finally {
          resolve();
        }
      });
    }),
  );

  if (expired) return <ExpiredLink invite={invite} />;

  return (
    <form onSubmit={submit} noValidate className="grid min-w-0 gap-5">
      <ControlledField form={form} name="password" label="New password" required hint={`At least ${PASSWORD_MIN} characters.`}>
        {({ field, id, aria }) => <PasswordInput id={id} autoComplete="new-password" maxLength={128} autoFocus {...aria} name={field.name} ref={field.ref} value={field.value ?? ""} onChange={field.onChange} onBlur={field.onBlur} />}
      </ControlledField>
      <ControlledField form={form} name="confirm" label="New password again" required>
        {({ field, id, aria }) => <PasswordInput id={id} autoComplete="new-password" maxLength={128} {...aria} name={field.name} ref={field.ref} value={field.value ?? ""} onChange={field.onChange} onBlur={field.onBlur} />}
      </ControlledField>
      <FormRootError form={form} />
      <Button type="submit" size="lg" fullWidth loading={pending || leaving}>
        {invite ? "Set my password" : "Change password"}
      </Button>
    </form>
  );
}

/** Shown for an expired, used or mangled link, whether Better Auth said so in the address or on submit. */
export function ExpiredLink({ invite }: { invite: boolean }) {
  return (
    <Alert
      tone="warning"
      role="alert"
      title="This link has expired or has already been used"
      action={
        <Button asChild>
          <Link href="/forgot-password">Send me a new link</Link>
        </Button>
      }
    >
      {invite
        ? "Invitation links work for one hour and only once. Ask the owner to send a new one from the team screen, or ask for a new link yourself with the email address you were invited at."
        : "Reset links work for one hour and only once. Ask for a new one and use the newest email we send."}
    </Alert>
  );
}
