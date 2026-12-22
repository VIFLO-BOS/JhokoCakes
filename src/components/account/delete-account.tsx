"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { authClient } from "@/lib/auth-client";
import { deleteMyAccount } from "@/modules/account/actions";
import { DELETE_CONFIRMATION } from "@/modules/account/types";
import { Field, fieldAria } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";

/**
 * Deleting the account (ARCHITECTURE §8.7). The server refuses while an order is unpaid or on its
 * way, and refuses staff accounts; the person types DELETE to confirm.
 */
export function DeleteAccount({ email }: { email: string }) {
  const router = useRouter();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const inputId = `${id}-confirm`;

  const confirm = () =>
    start(async () => {
      setError(null);
      const result = await deleteMyAccount({ confirmation: typed.trim() as typeof DELETE_CONFIRMATION });
      if (!result.ok) {
        setError(result.fieldErrors?.confirmation?.[0] ?? result.message);
        return;
      }
      // The account and its sessions are gone; clear this browser's sign-in cookies too.
      await authClient.signOut().catch(() => null);
      setOpen(false);
      toast.success("Your account has been deleted. Thank you for baking with us.");
      router.replace("/");
      router.refresh();
    });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        setTyped("");
        setError(null);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="destructive">
          <Trash2 aria-hidden />
          Delete my account
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete your account?</DialogTitle>
          <DialogDescription>
            This removes the account for <span className="font-medium break-anywhere text-fg">{email}</span> straight away and cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <form
          className="mt-5 grid min-w-0 gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            confirm();
          }}
        >
          <Field label={`Type ${DELETE_CONFIRMATION} to confirm`} htmlFor={inputId} error={error}>
            <Input id={inputId} value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={20} {...fieldAria(inputId, { error })} />
          </Field>
          <DialogFooter className="mt-2">
            <Button variant="ghost" disabled={pending} onClick={() => setOpen(false)}>
              Keep my account
            </Button>
            <Button type="submit" variant="destructive" className="bg-danger text-noir not-disabled:hover:bg-danger/90 not-disabled:hover:text-noir" loading={pending} disabled={typed.trim() !== DELETE_CONFIRMATION}>
              Delete account
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
