"use client";

import type { FormEventHandler, ReactNode } from "react";
import type { ActionFail } from "@/lib/result";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export interface ItemFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  pending: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
  submitLabel: string;
  children: ReactNode;
}

/** The dialog that adds or edits one gallery photo, testimonial or question. It cannot be closed mid-save. */
export function ItemFormDialog({ open, onOpenChange, title, description, pending, onSubmit, submitLabel, children }: ItemFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => (pending ? undefined : onOpenChange(next))}>
      <DialogContent className="xs:max-w-xl">
        <form onSubmit={onSubmit} noValidate>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <fieldset disabled={pending} className="m-0 mt-5 grid min-w-0 gap-4 border-0 p-0">
            {children}
          </fieldset>
          <DialogFooter>
            <Button variant="ghost" disabled={pending} onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** The save actions nest the item under `data`; field paths on the form are relative to it. */
export function withoutDataPrefix(result: ActionFail): ActionFail {
  const fieldErrors = Object.fromEntries(Object.entries(result.fieldErrors ?? {}).map(([path, messages]) => [path.replace(/^data\./, ""), messages]));
  return { ...result, fieldErrors };
}

export const OFFLINE_MESSAGE = "We could not reach the server. Check your connection and try again.";
