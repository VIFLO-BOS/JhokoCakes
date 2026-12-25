"use client";

import { KeyRound, Smartphone } from "lucide-react";
import { useState, useTransition } from "react";
import { authClient } from "@/lib/auth-client";
import { CheckboxField, TextField } from "@/components/forms/field";
import { FormRootError, useZodForm } from "@/components/forms/form";
import { authErrorMessage, isTwoFactorTimeout, NETWORK_ERROR } from "@/components/auth/auth-errors";
import { AuthButton } from "@/components/auth/auth-parts";
import { continueAfterSignIn } from "@/components/auth/continue";
import { backupCodeSchema, totpCodeSchema } from "@/components/auth/schemas";

type Method = "totp" | "backup";

/** The second step of signing in for accounts with two-step verification on. */
export function TwoFactorForm({ next }: { next: string | null }) {
  const [method, setMethod] = useState<Method>("totp");

  return (
    <div className="grid min-w-0 gap-4">
      {method === "totp" ? <TotpForm next={next} /> : <BackupCodeForm next={next} />}
      <div className="border-t border-hair-10 pt-3">
        <button
          type="button"
          onClick={() => setMethod(method === "totp" ? "backup" : "totp")}
          className="inline-flex min-h-11 max-w-full items-center gap-2 text-left text-fg-60 underline decoration-hair-35 underline-offset-4 transition-colors duration-200 hover:text-gold-bright hover:decoration-gold-bright"
        >
          {method === "totp" ? <KeyRound aria-hidden="true" className="size-[1.125rem] shrink-0" /> : <Smartphone aria-hidden="true" className="size-[1.125rem] shrink-0" />}
          {method === "totp" ? "Use a backup code instead" : "Use my authenticator app instead"}
        </button>
        <p className="mt-1 text-sm leading-normal text-fg-60">
          {method === "totp" ? "Lost your phone? Each backup code you saved when you set this up works once." : "Open your authenticator app and use the 6-digit code it shows for Jhoko Cakes."}
        </p>
      </div>
    </div>
  );
}

function timeoutPath(next: string | null): string {
  return `/login?notice=timeout${next ? `&next=${encodeURIComponent(next)}` : ""}`;
}

const TRUST_HINT = "You will not be asked for a code on this browser for 30 days. Leave this off on a shared computer.";

function TotpForm({ next }: { next: string | null }) {
  const [pending, start] = useTransition();
  const [leaving, setLeaving] = useState(false);
  const form = useZodForm(totpCodeSchema, { defaultValues: { code: "", trustDevice: false } });

  const submit = form.handleSubmit((values) =>
    new Promise<void>((resolve) => {
      start(async () => {
        try {
          const { error } = await authClient.twoFactor.verifyTotp({ code: values.code, trustDevice: values.trustDevice });
          if (error) {
            if (isTwoFactorTimeout(error)) {
              setLeaving(true);
              window.location.assign(timeoutPath(next));
              return;
            }
            form.setError("code", { type: "server", message: authErrorMessage(error) }, { shouldFocus: true });
            return;
          }
          setLeaving(true);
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

  return (
    <form onSubmit={submit} noValidate className="grid min-w-0 gap-4">
      <TextField
        form={form}
        name="code"
        label="6-digit code from your authenticator app"
        required
        autoFocus
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9 ]*"
        maxLength={7}
        inputClassName="price-figures text-lg"
      />
      <CheckboxField form={form} name="trustDevice" label="Trust this browser for 30 days" hint={TRUST_HINT} />
      <FormRootError form={form} />
      <AuthButton type="submit" loading={pending || leaving}>
        Verify and sign in
      </AuthButton>
    </form>
  );
}

function BackupCodeForm({ next }: { next: string | null }) {
  const [pending, start] = useTransition();
  const [leaving, setLeaving] = useState(false);
  const form = useZodForm(backupCodeSchema, { defaultValues: { code: "", trustDevice: false } });

  const submit = form.handleSubmit((values) =>
    new Promise<void>((resolve) => {
      start(async () => {
        try {
          const { error } = await authClient.twoFactor.verifyBackupCode({ code: values.code, trustDevice: values.trustDevice });
          if (error) {
            if (isTwoFactorTimeout(error)) {
              setLeaving(true);
              window.location.assign(timeoutPath(next));
              return;
            }
            form.setError("code", { type: "server", message: authErrorMessage(error) }, { shouldFocus: true });
            return;
          }
          setLeaving(true);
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

  return (
    <form onSubmit={submit} noValidate className="grid min-w-0 gap-4">
      <TextField
        form={form}
        name="code"
        label="Backup code"
        hint="One of the codes you saved, for example aB3dE-x9Kq2. Each works once."
        required
        autoFocus
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        maxLength={40}
      />
      <CheckboxField form={form} name="trustDevice" label="Trust this browser for 30 days" hint={TRUST_HINT} />
      <FormRootError form={form} />
      <AuthButton type="submit" loading={pending || leaving}>
        Verify and sign in
      </AuthButton>
    </form>
  );
}
