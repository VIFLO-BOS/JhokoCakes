"use client";

import { UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ROLE_LABELS } from "@/server/auth/permissions";
import { inviteStaffAction } from "@/modules/team/actions";
import { TEAM_ROLES, TEAM_ROLE_SUMMARY, inviteStaffSchema, type InviteStaffInput } from "@/modules/team/types";
import { SelectField, TextField } from "@/components/forms/field";
import { applyActionErrors, FormRootError, useZodForm } from "@/components/forms/form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toaster";

const EMPTY: InviteStaffInput = { name: "", email: "", role: "staff" };

/**
 * Invites a member of staff: creates their account (or gives an existing, confirmed customer
 * account the role) and emails them a link to choose their password.
 */
export function InviteStaffDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const form = useZodForm(inviteStaffSchema, { defaultValues: EMPTY });
  const role = form.watch("role");

  const submit = form.handleSubmit((values) =>
    new Promise<void>((resolve) => {
      start(async () => {
        try {
          const result = await inviteStaffAction(values);
          if (!result.ok) {
            applyActionErrors(form, result);
            return;
          }
          const { email, created, emailSent } = result.data;
          const what = created ? `Invited ${email}` : `${email} now has dashboard access`;
          if (emailSent) toast.success(`${what}. We emailed them a link to choose their password.`);
          else toast.error(`${what}, but the email could not be sent. Use "Email a set-password link" on their row to try again.`, { duration: 12000 });
          setOpen(false);
          form.reset(EMPTY);
          router.refresh();
        } catch {
          form.setError("root", { type: "server", message: "We could not reach the server. Check your connection and try again." });
        } finally {
          resolve();
        }
      });
    }),
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        if (!next) form.reset(EMPTY);
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <UserPlus aria-hidden="true" />
          Invite a team member
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} noValidate>
          <DialogHeader>
            <DialogTitle>Invite a team member</DialogTitle>
            <DialogDescription>They get an email with a link to choose their password. The link works for one hour; you can send a new one from their row.</DialogDescription>
          </DialogHeader>
          <div className="mt-4 grid min-w-0 gap-4">
            <TextField form={form} name="name" label="Full name" required autoComplete="off" maxLength={80} />
            <TextField form={form} name="email" label="Email address" type="email" required autoComplete="off" inputMode="email" maxLength={254} />
            <SelectField form={form} name="role" label="Role" required options={TEAM_ROLES.map((value) => ({ value, label: ROLE_LABELS[value] }))} />
            <p className="text-sm text-cocoa">{TEAM_ROLE_SUMMARY[role as keyof typeof TEAM_ROLE_SUMMARY]}</p>
            <FormRootError form={form} />
          </div>
          <DialogFooter>
            <Button variant="ghost" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              Send invitation
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
