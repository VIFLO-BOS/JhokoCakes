"use client";

import { useState, type ReactNode } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export interface ConfirmDialogProps {
  /** The element that opens the dialog: a single `Button` (or anything that accepts a ref and `onClick`). */
  trigger: ReactNode;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  /** "danger" for deleting, cancelling and refunding. */
  tone?: "danger" | "default";
  /**
   * Runs when the person confirms. The dialog closes when it finishes. Return `false` to keep it open
   * (after showing why, e.g. in a toast, when an action result is not ok).
   */
  onConfirm: () => Promise<void | boolean> | void | boolean;
  /** Extra content between the description and the buttons, e.g. a reason field. */
  children?: ReactNode;
}

export function ConfirmDialog({ trigger, title, description, confirmLabel, cancelLabel = "Cancel", tone = "default", onConfirm, children }: ConfirmDialogProps) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  const confirm = async () => {
    setPending(true);
    setFailed(false);
    try {
      const outcome = await onConfirm();
      if (outcome !== false) setOpen(false);
    } catch (error) {
      console.error(error);
      setFailed(true);
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setFailed(false);
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children ? <div className="mt-4 min-w-0">{children}</div> : null}
        {failed ? (
          <Alert tone="danger" role="alert" className="mt-4">
            That did not go through. Please try again.
          </Alert>
        ) : null}
        <DialogFooter>
          <Button variant="ghost" disabled={pending} onClick={() => setOpen(false)}>
            {cancelLabel}
          </Button>
          {tone === "danger" ? (
            <Button variant="destructive" loading={pending} onClick={confirm} className="bg-danger text-white not-disabled:hover:bg-danger/90">
              {confirmLabel}
            </Button>
          ) : (
            <Button loading={pending} onClick={confirm}>
              {confirmLabel}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
