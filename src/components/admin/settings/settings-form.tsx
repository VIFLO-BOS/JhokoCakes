"use client";

import { RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEventHandler, type ReactNode } from "react";
import type { FieldValues, UseFormReturn } from "react-hook-form";
import { formatInstant } from "@/lib/dates";
import type { ActionFail, ActionResult } from "@/lib/result";
import { cn } from "@/lib/utils";
import { applyActionErrors, FormRootError } from "@/components/forms/form";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { Panel, PanelHeader } from "@/components/ui/card";
import { toast } from "@/components/ui/toaster";
import { useUnsavedChangesGuard } from "@/components/admin/catalog/shared";

/**
 * The delivery actions take `{ id, data }`, so their field errors come back as `data.name`.
 * This strips the prefix so they land on the form's own fields.
 */
export function withoutDataPrefix(failure: ActionFail): ActionFail {
  if (!failure.fieldErrors) return failure;
  return { ...failure, fieldErrors: Object.fromEntries(Object.entries(failure.fieldErrors).map(([path, messages]) => [path.replace(/^data\./, ""), messages])) };
}

/**
 * Moves focus to the first field marked invalid inside `container` (or the page). React Hook Form
 * focuses fields it holds a ref for; controlled inputs such as time pickers and tag lists need this.
 */
export function focusFirstError(container?: HTMLElement | null): void {
  window.setTimeout(() => {
    const root = container ?? document;
    const invalid = root.querySelector<HTMLElement>("[aria-invalid=\"true\"]");
    if (invalid && document.activeElement !== invalid) {
      invalid.focus({ preventScroll: true });
      invalid.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }, 60);
}

/** When a settings key was last saved, and by whom (serialised from the server). */
export type SettingsChangeView = { at: string; byName: string | null } | null;

/**
 * Submits a settings form through its Server Action. On success the form is reset to what the
 * server stored (so "unsaved changes" clears and normalised values such as phone numbers show),
 * a toast confirms it, and the page's server data is refreshed. On failure the server's field
 * errors land on the right fields.
 */
export function useSettingsSave<TValues extends FieldValues, TOutput, TSaved>(
  form: UseFormReturn<TValues, unknown, TOutput>,
  save: (values: TOutput) => Promise<ActionResult<TSaved>>,
  options: { success: string; toFormValues: (saved: TSaved) => TValues },
) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const dirty = form.formState.isDirty;
  const allowLeave = useUnsavedChangesGuard(dirty);

  const submit = form.handleSubmit(
    (values) =>
      new Promise<void>((resolve) => {
        start(async () => {
          try {
            const result = await save(values);
            if (!result.ok) {
              applyActionErrors(form, result);
              toast.error(result.message);
              focusFirstError();
              return;
            }
            allowLeave.current = true;
            form.reset(options.toFormValues(result.data));
            setSavedAt(new Date());
            toast.success(options.success);
            router.refresh();
          } catch {
            form.setError("root", { type: "server", message: "We could not reach the server. Check your connection and try again." });
          } finally {
            resolve();
          }
        });
      }),
    () => {
      toast.error("Please check the highlighted fields.");
      focusFirstError();
    },
  );

  return { submit, pending, savedAt, dirty };
}

export interface SettingsFormPanelProps<TValues extends FieldValues, TOutput> {
  form: UseFormReturn<TValues, unknown, TOutput>;
  title: string;
  description?: ReactNode;
  onSubmit: FormEventHandler<HTMLFormElement>;
  pending: boolean;
  savedAt: Date | null;
  change: SettingsChangeView;
  saveLabel?: string;
  /** Notices shown above the fields. */
  notice?: ReactNode;
  children: ReactNode;
}

/** A settings form in a panel: heading, fields, and a footer with the saved state and the save button. */
export function SettingsFormPanel<TValues extends FieldValues, TOutput>({
  form,
  title,
  description,
  onSubmit,
  pending,
  savedAt,
  change,
  saveLabel = "Save changes",
  notice,
  children,
}: SettingsFormPanelProps<TValues, TOutput>) {
  const dirty = form.formState.isDirty;
  const status = dirty
    ? "You have unsaved changes."
    : savedAt
      ? `Saved at ${formatInstant(savedAt, "time")}.`
      : change
        ? `Last changed ${formatInstant(change.at)}${change.byName ? ` by ${change.byName}` : ""}.`
        : "Using the starting values. Nothing has been saved here yet.";

  return (
    <Panel>
      <form onSubmit={onSubmit} noValidate className="grid min-w-0 gap-6">
        <PanelHeader title={title} description={description} className="mb-0" />
        {notice}
        <FormRootError form={form} />
        <div className="grid min-w-0 gap-8">{children}</div>
        <div className="flex min-w-0 flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p aria-live="polite" className={cn("min-w-0 text-sm break-anywhere", dirty ? "font-medium text-warning" : savedAt ? "font-medium text-success" : "text-muted")}>
            {status}
          </p>
          <div className="flex min-w-0 flex-col-reverse gap-2 xs:flex-row xs:justify-end">
            {dirty ? (
              <Button variant="ghost" disabled={pending} onClick={() => form.reset()} className="w-full xs:w-auto">
                <RotateCcw aria-hidden="true" />
                Undo changes
              </Button>
            ) : null}
            <SubmitButton pending={pending} className="w-full xs:w-auto">
              {saveLabel}
            </SubmitButton>
          </div>
        </div>
      </form>
    </Panel>
  );
}
