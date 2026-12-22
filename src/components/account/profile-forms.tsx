"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { z } from "zod";
import { authClient } from "@/lib/auth-client";
import { saveProfile } from "@/modules/customers/actions";
import { profileInputSchema } from "@/modules/customers/types";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/components/auth/schemas";
import { authErrorMessage, NETWORK_ERROR } from "@/components/auth/auth-errors";
import { useCart } from "@/components/cart/cart-context";
import { Field, FormGrid, SwitchField, TextField, fieldAria } from "@/components/forms/field";
import { FormRootError, applyActionErrors, useZodForm } from "@/components/forms/form";
import { PasswordInput } from "@/components/forms/password-input";
import { SubmitButton } from "@/components/forms/submit-button";
import { toast } from "@/components/ui/toaster";

/** Name, phone and email preference. The account id comes from the session on the server. */
export function ProfileForm({ defaults }: { defaults: { name: string; phone: string; marketingOptIn: boolean } }) {
  const router = useRouter();
  const { refresh } = useCart();
  const [pending, start] = useTransition();
  const form = useZodForm(profileInputSchema, { defaultValues: defaults });

  const onSubmit = form.handleSubmit((values) =>
    start(async () => {
      const result = await saveProfile(values);
      if (!result.ok) {
        applyActionErrors(form, result);
        toast.error(result.message);
        return;
      }
      // The session cookie keeps a short-lived copy of the name: read it again so the new one shows everywhere.
      await authClient.getSession({ query: { disableCookieCache: true } }).catch(() => null);
      form.reset(values);
      toast.success("Your details are saved");
      router.refresh();
      void refresh();
    }),
  );

  return (
    <form onSubmit={onSubmit} noValidate className="grid min-w-0 gap-4">
      <FormGrid>
        <TextField form={form} name="name" label="Full name" required autoComplete="name" maxLength={80} />
        <TextField form={form} name="phone" label="Phone number" optional type="tel" inputMode="tel" autoComplete="tel" maxLength={20} placeholder="0803 123 4567" hint="For questions about your orders. Checkout asks for it too." />
      </FormGrid>
      <SwitchField form={form} name="marketingOptIn" label="Email me about new cakes and seasonal offers" hint="Order, payment and account emails are always sent, whatever you choose here." />
      <FormRootError form={form} />
      <div className="flex flex-col 2xs:flex-row">
        <SubmitButton pending={pending}>Save details</SubmitButton>
      </div>
    </form>
  );
}

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password.").max(PASSWORD_MAX, "That password is too long."),
    newPassword: z.string().min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters.`).max(PASSWORD_MAX, `Use at most ${PASSWORD_MAX} characters.`),
    confirm: z.string().min(1, "Enter the new password again."),
  })
  .refine((value) => value.newPassword === value.confirm, { path: ["confirm"], message: "The two passwords do not match." })
  .refine((value) => value.newPassword !== value.currentPassword, { path: ["newPassword"], message: "Choose a password different from your current one." });

/** Changes the password through Better Auth, which checks the current one. Other devices are signed out. */
export function PasswordForm() {
  const [pending, start] = useTransition();
  const form = useZodForm(passwordSchema, { defaultValues: { currentPassword: "", newPassword: "", confirm: "" } });
  const errors = form.formState.errors;

  const onSubmit = form.handleSubmit((values) =>
    start(async () => {
      try {
        const { error } = await authClient.changePassword({ currentPassword: values.currentPassword, newPassword: values.newPassword, revokeOtherSessions: true });
        if (error) {
          const message = authErrorMessage(error);
          if (error.code === "INVALID_PASSWORD" || error.code === "CREDENTIAL_ACCOUNT_NOT_FOUND") form.setError("currentPassword", { type: "server", message }, { shouldFocus: true });
          else if (error.code === "PASSWORD_TOO_SHORT" || error.code === "PASSWORD_TOO_LONG") form.setError("newPassword", { type: "server", message }, { shouldFocus: true });
          else form.setError("root", { type: "server", message });
          return;
        }
        form.reset({ currentPassword: "", newPassword: "", confirm: "" });
        toast.success("Password changed. Any other devices have been signed out.");
      } catch {
        form.setError("root", { type: "server", message: NETWORK_ERROR });
      }
    }),
  );

  const fields = [
    { name: "currentPassword", label: "Current password", autoComplete: "current-password", hint: undefined },
    { name: "newPassword", label: "New password", autoComplete: "new-password", hint: `At least ${PASSWORD_MIN} characters. A short phrase is easy to remember and hard to guess.` },
    { name: "confirm", label: "Confirm the new password", autoComplete: "new-password", hint: undefined },
  ] as const;

  return (
    <form onSubmit={onSubmit} noValidate className="grid min-w-0 gap-4">
      <FormGrid>
        {fields.map((field) => {
          const id = `password-${field.name}`;
          const error = errors[field.name]?.message;
          return (
            <Field key={field.name} label={field.label} htmlFor={id} hint={field.hint} error={error} required className={field.name === "currentPassword" ? "sm:col-span-2" : undefined}>
              <PasswordInput id={id} autoComplete={field.autoComplete} maxLength={PASSWORD_MAX} aria-required {...fieldAria(id, { hint: field.hint, error })} {...form.register(field.name)} />
            </Field>
          );
        })}
      </FormGrid>
      <FormRootError form={form} />
      <div className="flex flex-col 2xs:flex-row">
        {/* An outline button: the details form above holds the page's one gold button. */}
        <SubmitButton pending={pending} variant="secondary">
          Change password
        </SubmitButton>
      </div>
    </form>
  );
}
