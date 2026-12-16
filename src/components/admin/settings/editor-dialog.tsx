"use client";

import { useRouter } from "next/navigation";
import { useTransition, type FormEventHandler, type ReactNode } from "react";
import type { FieldValues, UseFormReturn } from "react-hook-form";
import type { ActionResult } from "@/lib/result";
import { applyActionErrors, FormRootError } from "@/components/forms/form";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toaster";
import { focusFirstError, withoutDataPrefix } from "@/components/admin/settings/settings-form";

/**
 * Saves a delivery set-up record from a dialog form. A refusal from the server (an overlapping
 * time window, a record someone else deleted) is shown inside the dialog, which stays open.
 */
export function useEditorSave<TValues extends FieldValues, TOutput, TSaved>(
  form: UseFormReturn<TValues, unknown, TOutput>,
  save: (values: TOutput) => Promise<ActionResult<TSaved>>,
  options: { success: string | ((saved: TSaved) => string); onDone: () => void },
) {
  const router = useRouter();
  const [pending, start] = useTransition();

  const submit = form.handleSubmit(
    (values) =>
    new Promise<void>((resolve) => {
      start(async () => {
        try {
          const result = await save(values);
          if (!result.ok) {
            const failure = withoutDataPrefix(result);
            applyActionErrors(form, failure);
            focusFirstError(document.querySelector<HTMLElement>("[role=dialog]"));
            // Field errors show on their fields; a refusal with no field shows at the top of the form.
            if (failure.fieldErrors && Object.keys(failure.fieldErrors).some((key) => key !== "_form")) toast.error(failure.message);
            return;
          }
          toast.success(typeof options.success === "function" ? options.success(result.data) : options.success);
          options.onDone();
          router.refresh();
        } catch {
          form.setError("root", { type: "server", message: "We could not reach the server. Check your connection and try again." });
        } finally {
          resolve();
        }
      });
    }),
    () => focusFirstError(document.querySelector<HTMLElement>("[role=dialog]")),
  );

  return { submit, pending };
}

export interface EditorDialogProps<TValues extends FieldValues, TOutput> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  form: UseFormReturn<TValues, unknown, TOutput>;
  onSubmit: FormEventHandler<HTMLFormElement>;
  pending: boolean;
  saveLabel: string;
  children: ReactNode;
}

/** A dialog holding one record's form, with Cancel and Save. It cannot be closed while saving. */
export function EditorDialog<TValues extends FieldValues, TOutput>({ open, onOpenChange, title, description, form, onSubmit, pending, saveLabel, children }: EditorDialogProps<TValues, TOutput>) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <form onSubmit={onSubmit} noValidate>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description ? <DialogDescription>{description}</DialogDescription> : null}
          </DialogHeader>
          <FormRootError form={form} className="mt-4" />
          <div className="mt-5 grid min-w-0 gap-4">{children}</div>
          <DialogFooter>
            <Button variant="ghost" disabled={pending} onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <SubmitButton pending={pending}>{saveLabel}</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
