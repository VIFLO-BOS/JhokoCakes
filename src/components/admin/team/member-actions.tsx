"use client";

import { LogOut, Mail, MoreHorizontal, UserCog, UserMinus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { fail } from "@/lib/result";
import { ROLE_LABELS } from "@/server/auth/permissions";
import { changeStaffRoleAction, removeStaffAccessAction, resendInvitationAction, revokeStaffSessionsAction } from "@/modules/team/actions";
import { TEAM_ROLES, TEAM_ROLE_SUMMARY, changeRoleSchema, removeAccessSchema, teamChangeProblem, type TeamMember } from "@/modules/team/types";
import { ControlledField, SelectField } from "@/components/forms/field";
import { applyActionErrors, FormRootError, useZodForm } from "@/components/forms/form";
import { PasswordInput } from "@/components/forms/password-input";
import { ConfirmAction } from "@/components/admin/catalog/shared";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/toaster";

type Props = { member: TeamMember; currentUserId: string; adminCount: number };

/** The row menu on the team screen. Not shown on the admin's own row. */
export function MemberActions({ member, currentUserId, adminCount }: Props) {
  const [dialog, setDialog] = useState<"role" | "remove" | "sessions" | "link" | null>(null);
  const close = (open: boolean) => {
    if (!open) setDialog(null);
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={`Manage ${member.name}`}>
            <MoreHorizontal aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onSelect={() => setDialog("role")}>
            <UserCog aria-hidden="true" />
            Change role
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setDialog("link")}>
            <Mail aria-hidden="true" />
            Email a set-password link
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setDialog("sessions")}>
            <LogOut aria-hidden="true" />
            Sign out everywhere
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem tone="danger" onSelect={() => setDialog("remove")}>
            <UserMinus aria-hidden="true" />
            Remove dashboard access
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {dialog === "role" ? <ChangeRoleDialog member={member} currentUserId={currentUserId} adminCount={adminCount} onOpenChange={close} /> : null}
      {dialog === "remove" ? <RemoveAccessDialog member={member} currentUserId={currentUserId} adminCount={adminCount} onOpenChange={close} /> : null}

      <ConfirmAction
        open={dialog === "sessions"}
        onOpenChange={close}
        title={`Sign ${member.name} out everywhere?`}
        description={
          member.activeSessions > 0
            ? `This ends their ${member.activeSessions} open ${member.activeSessions === 1 ? "session" : "sessions"} at once. They can sign in again with their password${member.twoFactorEnabled ? " and authenticator code" : ""}.`
            : "They have no open sessions right now. Signing out everywhere is still safe to do."
        }
        confirmLabel="Sign out everywhere"
        action={() => revokeStaffSessionsAction({ userId: member.id })}
        success={`${member.name} has been signed out everywhere`}
      />
      <ConfirmAction
        open={dialog === "link"}
        onOpenChange={close}
        tone="default"
        title={`Email ${member.name} a set-password link?`}
        description={`We send ${member.email} a new invitation with a link to choose a password. It works for one hour. Their current password keeps working until they use it.`}
        confirmLabel="Send link"
        action={async () => {
          const result = await resendInvitationAction({ userId: member.id });
          if (result.ok && !result.data.emailSent) return fail("email_failed", "The email could not be sent right now. Please try again in a moment.");
          return result;
        }}
        success={`Link sent to ${member.email}`}
      />
    </>
  );
}

function RoleSummary({ role }: { role: string }) {
  const summary = (TEAM_ROLE_SUMMARY as Record<string, string>)[role];
  return summary ? <p className="text-sm text-cocoa">{summary}</p> : null;
}

function ChangeRoleDialog({ member, currentUserId, adminCount, onOpenChange }: Props & { onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const form = useZodForm(changeRoleSchema, { defaultValues: { userId: member.id, role: member.role, password: "" } });
  const role = form.watch("role");
  const problem = role !== member.role ? teamChangeProblem({ actorId: currentUserId, target: member, nextRole: role, adminCount }) : null;

  const submit = form.handleSubmit((values) =>
    new Promise<void>((resolve) => {
      start(async () => {
        try {
          const result = await changeStaffRoleAction(values);
          if (!result.ok) {
            applyActionErrors(form, result);
            return;
          }
          toast.success(result.data.changed ? `${member.name} is now ${ROLE_LABELS[result.data.role].toLowerCase()}` : "Nothing changed: that is already their role");
          onOpenChange(false);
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
    <Dialog open onOpenChange={(open) => !pending && onOpenChange(open)}>
      <DialogContent>
        <form onSubmit={submit} noValidate>
          <DialogHeader>
            <DialogTitle>Change {member.name}&rsquo;s role</DialogTitle>
            <DialogDescription>The new role applies from their next click in the dashboard. The change is recorded in the audit log.</DialogDescription>
          </DialogHeader>
          <div className="mt-4 grid min-w-0 gap-4">
            <SelectField form={form} name="role" label="Role" required options={TEAM_ROLES.map((value) => ({ value, label: ROLE_LABELS[value] }))} />
            <RoleSummary role={role} />
            {problem ? <Alert tone="warning">{problem}</Alert> : null}
            <ControlledField form={form} name="password" label="Your password" required hint="Role changes need your own password again.">
              {({ field, id, aria }) => <PasswordInput id={id} autoComplete="current-password" {...aria} name={field.name} ref={field.ref} value={field.value ?? ""} onChange={field.onChange} onBlur={field.onBlur} />}
            </ControlledField>
            <FormRootError form={form} />
          </div>
          <DialogFooter>
            <Button variant="ghost" disabled={pending} onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={pending} disabled={Boolean(problem) || role === member.role}>
              Change role
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function RemoveAccessDialog({ member, currentUserId, adminCount, onOpenChange }: Props & { onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const form = useZodForm(removeAccessSchema, { defaultValues: { userId: member.id, password: "" } });
  const problem = teamChangeProblem({ actorId: currentUserId, target: member, nextRole: "customer", adminCount });

  const submit = form.handleSubmit((values) =>
    new Promise<void>((resolve) => {
      start(async () => {
        try {
          const result = await removeStaffAccessAction(values);
          if (!result.ok) {
            applyActionErrors(form, result);
            return;
          }
          toast.success(`${member.name} no longer has dashboard access`);
          onOpenChange(false);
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
    <Dialog open onOpenChange={(open) => !pending && onOpenChange(open)}>
      <DialogContent>
        <form onSubmit={submit} noValidate>
          <DialogHeader>
            <DialogTitle>Remove {member.name}&rsquo;s dashboard access?</DialogTitle>
            <DialogDescription>
              They are signed out everywhere at once and their account becomes a customer account. Their orders and history stay. You can invite them again later.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 grid min-w-0 gap-4">
            {problem ? <Alert tone="warning">{problem}</Alert> : null}
            <ControlledField form={form} name="password" label="Your password" required hint="Removing access needs your own password again.">
              {({ field, id, aria }) => <PasswordInput id={id} autoComplete="current-password" {...aria} name={field.name} ref={field.ref} value={field.value ?? ""} onChange={field.onChange} onBlur={field.onBlur} />}
            </ControlledField>
            <FormRootError form={form} />
          </div>
          <DialogFooter>
            <Button variant="ghost" disabled={pending} onClick={() => onOpenChange(false)}>
              Keep access
            </Button>
            <Button type="submit" variant="destructive" loading={pending} disabled={Boolean(problem)} className="bg-danger text-white not-disabled:hover:bg-danger/90">
              Remove access
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
