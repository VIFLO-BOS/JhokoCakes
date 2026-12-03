"use client";

import { useState, useTransition } from "react";
import { authClient } from "@/lib/auth-client";
import { normalisePhone } from "@/lib/phone";
import { saveProfile } from "@/modules/customers/actions";
import { ControlledField, TextField } from "@/components/forms/field";
import { FormRootError, useZodForm } from "@/components/forms/form";
import { PasswordInput } from "@/components/forms/password-input";
import { Button } from "@/components/ui/button";
import { authErrorMessage, NETWORK_ERROR } from "@/components/auth/auth-errors";
import { PASSWORD_MIN, registerSchema } from "@/components/auth/schemas";

/**
 * Creates a customer account. Better Auth signs the new customer in and sends the verification
 * email (its link returns to /verify-email). A phone number, when given, goes on the profile.
 */
export function RegisterForm({ next, defaultEmail = "" }: { next: string | null; defaultEmail?: string }) {
  const [pending, start] = useTransition();
  const [leaving, setLeaving] = useState(false);
  const form = useZodForm(registerSchema, { defaultValues: { name: "", email: defaultEmail, password: "", phone: "" } });

  const submit = form.handleSubmit((values) =>
    new Promise<void>((resolve) => {
      start(async () => {
        try {
          const phone = values.phone ? normalisePhone(values.phone) : null;
          if (values.phone && !phone) {
            form.setError("phone", { type: "validate", message: "Enter a valid phone number, for example 0803 123 4567." }, { shouldFocus: true });
            return;
          }

          const callbackURL = next ? `/verify-email?next=${encodeURIComponent(next)}` : "/verify-email";
          const { error } = await authClient.signUp.email({ name: values.name, email: values.email, password: values.password, callbackURL });
          if (error) {
            if (error.code === "PASSWORD_TOO_SHORT" || error.code === "PASSWORD_TOO_LONG") {
              form.setError("password", { type: "server", message: authErrorMessage(error) }, { shouldFocus: true });
            } else {
              form.setError("root", { type: "server", message: authErrorMessage(error) });
            }
            return;
          }
          setLeaving(true);

          const params = new URLSearchParams({ welcome: "1" });
          if (next) params.set("next", next);
          if (phone) {
            const saved = await saveProfile({ name: values.name, phone, marketingOptIn: false }).catch(() => null);
            if (!saved?.ok) params.set("phone", "unsaved");
          }
          window.location.assign(`/verify-email?${params.toString()}`);
        } catch {
          setLeaving(false);
          form.setError("root", { type: "server", message: NETWORK_ERROR });
        } finally {
          resolve();
        }
      });
    }),
  );

  return (
    <form onSubmit={submit} noValidate className="grid min-w-0 gap-5">
      <TextField form={form} name="name" label="Full name" required autoComplete="name" maxLength={80} autoFocus />
      <TextField form={form} name="email" label="Email address" type="email" required autoComplete="email" inputMode="email" maxLength={254} />
      <ControlledField form={form} name="password" label="Password" required hint={`At least ${PASSWORD_MIN} characters. A short sentence is easy to remember and hard to guess.`}>
        {({ field, id, aria }) => <PasswordInput id={id} autoComplete="new-password" maxLength={128} {...aria} name={field.name} ref={field.ref} value={field.value ?? ""} onChange={field.onChange} onBlur={field.onBlur} />}
      </ControlledField>
      <TextField form={form} name="phone" label="Phone number" optional type="tel" autoComplete="tel" inputMode="tel" maxLength={20} hint="For updates about your orders. You can add it later." />
      <FormRootError form={form} />
      <Button type="submit" size="lg" fullWidth loading={pending || leaving}>
        Create account
      </Button>
    </form>
  );
}
