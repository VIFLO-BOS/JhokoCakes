"use client";

import { Download, KeyRound, ShieldCheck, ShieldOff, Smartphone } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { authClient } from "@/lib/auth-client";
import { ControlledField, TextField } from "@/components/forms/field";
import { FormRootError, useZodForm } from "@/components/forms/form";
import { PasswordInput } from "@/components/forms/password-input";
import { CopyButton } from "@/components/data/copy-button";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, PanelHeader } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toaster";
import { authErrorMessage, NETWORK_ERROR, type AuthClientError } from "@/components/auth/auth-errors";
import { passwordOnlySchema, totpCodeSchema } from "@/components/auth/schemas";

/**
 * Two-step verification for a dashboard account (ARCHITECTURE §12.2, §19.1 #16), through Better
 * Auth's two-factor plugin: enrol an authenticator app, replace backup codes, or turn it off.
 *
 * No QR-code library is installed, so the setup key is shown as text to type or paste into the
 * app (every authenticator app offers "enter a setup key"); on a phone, the otpauth link opens the app directly.
 */
export interface TwoFactorSettingsProps {
  enabled: boolean;
  /** Staff must keep it on (REQUIRE_STAFF_2FA): turning it off is not offered. */
  required: boolean;
  email: string;
}

type Enrolment = { secret: string; uri: string; backupCodes: string[] };

export function TwoFactorSettings({ enabled, required, email }: TwoFactorSettingsProps) {
  const router = useRouter();
  const [stage, setStage] = useState<"idle" | "password" | "app" | "codes">("idle");
  const [enrolment, setEnrolment] = useState<Enrolment | null>(null);

  const finish = () => {
    setStage("idle");
    setEnrolment(null);
    toast.success("Two-step verification is on");
    router.refresh();
  };

  if (stage === "codes" && enrolment) {
    return (
      <Panel>
        <PanelHeader title="Save your backup codes" description="Two-step verification is now on." action={<StatusBadge on />} />
        <BackupCodes codes={enrolment.backupCodes} />
        <div className="mt-6">
          <Button size="lg" className="w-full xs:w-auto" onClick={finish}>
            I have saved my codes
          </Button>
        </div>
      </Panel>
    );
  }

  if (enabled) return <EnabledSettings required={required} />;

  return (
    <Panel>
      <PanelHeader title="Two-step verification" description="A code from an app on your phone, asked for each time you sign in on a new browser." action={<StatusBadge on={false} />} />
      {required ? (
        <Alert tone="warning" className="mb-5" title="Set this up to use the dashboard">
          Dashboard accounts must use two-step verification. The other dashboard pages open once it is on. It takes about two minutes.
        </Alert>
      ) : null}

      {stage === "idle" ? (
        <div className="grid min-w-0 gap-4">
          <p className="text-sm text-cocoa">
            You need an authenticator app on your phone, such as Google Authenticator, Microsoft Authenticator, 1Password or Authy. Someone who learns your password still cannot sign in without
            your phone.
          </p>
          <div>
            <Button className="w-full xs:w-auto" onClick={() => setStage("password")}>
              <ShieldCheck aria-hidden="true" />
              Set up two-step verification
            </Button>
          </div>
        </div>
      ) : null}

      {stage === "password" ? (
        <ConfirmPasswordStep
          onCancel={() => setStage("idle")}
          onConfirmed={(data) => {
            setEnrolment(data);
            setStage("app");
          }}
        />
      ) : null}

      {stage === "app" && enrolment ? (
        <AddToAppStep
          enrolment={enrolment}
          email={email}
          onCancel={() => {
            setEnrolment(null);
            setStage("idle");
          }}
          onVerified={() => setStage("codes")}
        />
      ) : null}
    </Panel>
  );
}

function StatusBadge({ on }: { on: boolean }) {
  return on ? (
    <Badge tone="success">
      <ShieldCheck aria-hidden="true" />
      On
    </Badge>
  ) : (
    <Badge tone="warning">
      <ShieldOff aria-hidden="true" />
      Off
    </Badge>
  );
}

function PasswordField({ form, hint }: { form: ReturnType<typeof usePasswordForm>; hint?: string }) {
  return (
    <ControlledField form={form} name="password" label="Your password" required hint={hint}>
      {({ field, id, aria }) => <PasswordInput id={id} autoComplete="current-password" maxLength={128} autoFocus {...aria} name={field.name} ref={field.ref} value={field.value ?? ""} onChange={field.onChange} onBlur={field.onBlur} />}
    </ControlledField>
  );
}

function usePasswordForm() {
  return useZodForm(passwordOnlySchema, { defaultValues: { password: "" } });
}

/** Puts a Better Auth error on the password field when it is about the password, otherwise on the form. */
function showError(form: ReturnType<typeof usePasswordForm>, error: AuthClientError) {
  if (error?.code === "INVALID_PASSWORD" || error?.code === "CREDENTIAL_ACCOUNT_NOT_FOUND") {
    form.setError("password", { type: "server", message: authErrorMessage(error) }, { shouldFocus: true });
  } else {
    form.setError("root", { type: "server", message: authErrorMessage(error) });
  }
}

/** Step 1: the password again, then Better Auth creates the secret and backup codes (not yet active). */
function ConfirmPasswordStep({ onCancel, onConfirmed }: { onCancel: () => void; onConfirmed: (enrolment: Enrolment) => void }) {
  const [pending, start] = useTransition();
  const form = usePasswordForm();

  const submit = form.handleSubmit((values) =>
    new Promise<void>((resolve) => {
      start(async () => {
        try {
          const { data, error } = await authClient.twoFactor.enable({ password: values.password });
          if (error || !data || !("totpURI" in data) || !data.totpURI) {
            showError(form, error);
            return;
          }
          const secret = new URL(data.totpURI).searchParams.get("secret") ?? "";
          if (!secret) {
            form.setError("root", { type: "server", message: "We could not read the setup key. Please try again." });
            return;
          }
          onConfirmed({ secret, uri: data.totpURI, backupCodes: data.backupCodes ?? [] });
        } catch {
          form.setError("root", { type: "server", message: NETWORK_ERROR });
        } finally {
          resolve();
        }
      });
    }),
  );

  return (
    <form onSubmit={submit} noValidate className="grid min-w-0 gap-4">
      <p className="text-sm text-cocoa">
        <span className="font-semibold text-espresso">Step 1 of 3.</span> Confirm it is you.
      </p>
      <PasswordField form={form} />
      <FormRootError form={form} />
      <div className="flex flex-col-reverse gap-2 xs:flex-row">
        <Button variant="ghost" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={pending}>
          Continue
        </Button>
      </div>
    </form>
  );
}

/** "JBSW Y3DP EHPK 3PXP": easier to read aloud and type than one long run of letters. */
function groupKey(secret: string): string {
  return secret.replace(/(.{4})/g, "$1 ").trim();
}

/** Step 2: add the key to the app, then prove it with a code (which switches two-step verification on). */
function AddToAppStep({ enrolment, email, onCancel, onVerified }: { enrolment: Enrolment; email: string; onCancel: () => void; onVerified: () => void }) {
  const [pending, start] = useTransition();
  const form = useZodForm(totpCodeSchema, { defaultValues: { code: "", trustDevice: false } });

  const submit = form.handleSubmit((values) =>
    new Promise<void>((resolve) => {
      start(async () => {
        try {
          const { error } = await authClient.twoFactor.verifyTotp({ code: values.code });
          if (error) {
            form.setError("code", { type: "server", message: authErrorMessage(error) }, { shouldFocus: true });
            return;
          }
          onVerified();
        } catch {
          form.setError("root", { type: "server", message: NETWORK_ERROR });
        } finally {
          resolve();
        }
      });
    }),
  );

  return (
    <div className="grid min-w-0 gap-5">
      <div className="grid min-w-0 gap-3">
        <p className="text-sm text-cocoa">
          <span className="font-semibold text-espresso">Step 2 of 3.</span> In your authenticator app, add an account and choose <span className="font-semibold text-espresso">Enter a setup key</span>{" "}
          (some apps say &ldquo;Enter code manually&rdquo;). Use these details:
        </p>
        <dl className="grid min-w-0 gap-3 rounded-panel border border-line bg-ivory p-4">
          <div className="min-w-0">
            <dt className="text-xs text-muted">Account name</dt>
            <dd className="text-sm break-anywhere text-espresso">Jhoko Cakes ({email})</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-muted">Setup key</dt>
            <dd className="mt-1 font-mono text-base font-semibold tracking-wide break-anywhere text-espresso" aria-label={`Setup key ${enrolment.secret.split("").join(" ")}`}>
              {groupKey(enrolment.secret)}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-muted">Type of key</dt>
            <dd className="text-sm text-espresso">Time-based, 6 digits</dd>
          </div>
        </dl>
        <div className="flex flex-col gap-2 xs:flex-row xs:flex-wrap">
          <CopyButton value={enrolment.secret} label="Copy setup key" />
          <Button asChild variant="secondary">
            <a href={enrolment.uri}>
              <Smartphone aria-hidden="true" />
              Open in authenticator app
            </a>
          </Button>
        </div>
        <p className="text-xs text-muted">&ldquo;Open in authenticator app&rdquo; works on the phone that has the app. On a computer, type or paste the key instead. A QR code is not available.</p>
      </div>

      <form onSubmit={submit} noValidate className="grid min-w-0 gap-4 border-t border-line pt-5">
        <p className="text-sm text-cocoa">
          <span className="font-semibold text-espresso">Step 3 of 3.</span> Enter the 6-digit code the app now shows for Jhoko Cakes.
        </p>
        <TextField form={form} name="code" label="6-digit code" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]*" maxLength={7} inputClassName="price-figures text-lg tracking-[0.3em] xs:max-w-48" />
        <FormRootError form={form} />
        <div className="flex flex-col-reverse gap-2 xs:flex-row">
          <Button variant="ghost" disabled={pending} onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" loading={pending}>
            Turn on two-step verification
          </Button>
        </div>
      </form>
    </div>
  );
}

/** The backup codes, shown once: copy them all or save them as a text file. */
function BackupCodes({ codes }: { codes: string[] }) {
  const text = codes.join("\n");
  const download = () => {
    const blob = new Blob([`Jhoko Cakes dashboard backup codes\nEach code works once.\n\n${text}\n`], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "jhoko-cakes-backup-codes.txt";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid min-w-0 gap-4">
      <Alert tone="warning" title="You will not see these codes again">
        If you lose your phone, each code lets you sign in once. Keep them somewhere safe and private, such as a password manager.
      </Alert>
      <ol className="grid min-w-0 grid-cols-1 gap-2 rounded-panel border border-line bg-ivory p-4 2xs:grid-cols-2" aria-label="Backup codes">
        {codes.map((code) => (
          <li key={code} className="font-mono text-base break-anywhere text-espresso">
            {code}
          </li>
        ))}
      </ol>
      <div className="flex flex-col gap-2 xs:flex-row xs:flex-wrap">
        <CopyButton value={text} label="Copy all codes" />
        <Button variant="secondary" onClick={download}>
          <Download aria-hidden="true" />
          Download as a text file
        </Button>
      </div>
    </div>
  );
}

/** Two-step verification is on: replace backup codes, or turn it off (unless staff must keep it). */
function EnabledSettings({ required }: { required: boolean }) {
  const router = useRouter();
  const [dialog, setDialog] = useState<"codes" | "disable" | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);

  return (
    <div className="grid min-w-0 gap-5">
      <Panel>
        <PanelHeader title="Two-step verification" description="Each time you sign in on a new browser, we ask for a code from your authenticator app." action={<StatusBadge on />} />
        <p className="text-sm text-cocoa">If you change phones, turn this off and set it up again on the new phone{required ? " (ask an admin to help, as it is required)" : ""}.</p>
      </Panel>

      <Panel>
        <PanelHeader
          title="Backup codes"
          description="For signing in without your phone. Making new ones cancels all the old ones."
          action={
            <Button variant="secondary" onClick={() => setDialog("codes")}>
              <KeyRound aria-hidden="true" />
              Make new codes
            </Button>
          }
        />
        {codes ? <BackupCodes codes={codes} /> : <p className="text-sm text-muted">Your codes were shown once, when you made them. If you have lost them, make new ones.</p>}
      </Panel>

      <Panel>
        <PanelHeader
          title="Turn off two-step verification"
          description={required ? "Dashboard accounts must keep two-step verification on." : "Signing in will need only your password. We recommend keeping it on."}
          action={
            required ? null : (
              <Button variant="destructive" onClick={() => setDialog("disable")}>
                <ShieldOff aria-hidden="true" />
                Turn off
              </Button>
            )
          }
        />
        {required ? <p className="text-sm text-muted">This setting is fixed for staff accounts on this site, so turning it off is not available.</p> : null}
      </Panel>

      {dialog === "codes" ? (
        <PasswordDialog
          title="Make new backup codes?"
          description="Your old backup codes stop working straight away."
          confirmLabel="Make new codes"
          onClose={() => setDialog(null)}
          run={async (password) => {
            const { data, error } = await authClient.twoFactor.generateBackupCodes({ password });
            if (error || !data) return error ?? { status: 500 };
            setCodes(data.backupCodes);
            toast.success("New backup codes made. Save them now.");
            return null;
          }}
        />
      ) : null}
      {dialog === "disable" ? (
        <PasswordDialog
          title="Turn off two-step verification?"
          description="Your account will be protected by your password alone."
          confirmLabel="Turn off"
          danger
          onClose={() => setDialog(null)}
          run={async (password) => {
            const { error } = await authClient.twoFactor.disable({ password });
            if (error) return error;
            toast.success("Two-step verification is off");
            router.refresh();
            return null;
          }}
        />
      ) : null}
    </div>
  );
}

function PasswordDialog({
  title,
  description,
  confirmLabel,
  danger = false,
  onClose,
  run,
}: {
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  onClose: () => void;
  /** Returns the error to show, or null when done. */
  run: (password: string) => Promise<AuthClientError>;
}) {
  const [pending, start] = useTransition();
  const form = usePasswordForm();

  const submit = form.handleSubmit((values) =>
    new Promise<void>((resolve) => {
      start(async () => {
        try {
          const error = await run(values.password);
          if (error) {
            showError(form, error);
            return;
          }
          onClose();
        } catch {
          form.setError("root", { type: "server", message: NETWORK_ERROR });
        } finally {
          resolve();
        }
      });
    }),
  );

  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent>
        <form onSubmit={submit} noValidate>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <div className="mt-4 grid min-w-0 gap-4">
            <PasswordField form={form} />
            <FormRootError form={form} />
          </div>
          <DialogFooter>
            <Button variant="ghost" disabled={pending} onClick={onClose}>
              Cancel
            </Button>
            {danger ? (
              <Button type="submit" variant="destructive" loading={pending} className="bg-danger text-white not-disabled:hover:bg-danger/90">
                {confirmLabel}
              </Button>
            ) : (
              <Button type="submit" loading={pending}>
                {confirmLabel}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
