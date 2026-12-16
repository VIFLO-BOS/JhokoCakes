"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { z } from "zod";
import { saveInternalNote } from "@/modules/custom-orders/actions";
import { TextareaField } from "@/components/forms/field";
import { FormRootError, applyActionErrors, useZodForm } from "@/components/forms/form";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toaster";

const noteSchema = z.object({ note: z.string().max(4000, "Keep the note under 4,000 characters.") });

/** The request's internal note: one shared text for staff, never shown to the customer. */
export function InternalNoteForm({ inquiryId, note }: { inquiryId: string; note: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const form = useZodForm(noteSchema, { defaultValues: { note } });

  const submit = form.handleSubmit((values) =>
    new Promise<void>((resolve) => {
      start(async () => {
        try {
          const result = await saveInternalNote({ id: inquiryId, note: values.note });
          if (!result.ok) {
            applyActionErrors(form, result);
            return;
          }
          toast.success(values.note.trim() ? "Internal note saved" : "Internal note cleared");
          form.reset({ note: values.note.trim() });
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
    <form onSubmit={submit} noValidate className="grid min-w-0 gap-3">
      <TextareaField form={form} name="note" label="Internal note" rows={4} maxLength={4000} hint="Staff only. For example: tasting booked for Friday; prefers less sugar." />
      <FormRootError form={form} />
      <div className="flex min-w-0 flex-col 2xs:flex-row">
        <Button type="submit" variant="secondary" loading={pending} disabled={!form.formState.isDirty}>
          Save note
        </Button>
      </div>
    </form>
  );
}
