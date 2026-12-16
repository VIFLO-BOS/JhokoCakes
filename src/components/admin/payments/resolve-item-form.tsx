"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { resolveReconciliationItemAction } from "@/modules/payments/admin-actions";
import { resolveItemSchema } from "@/components/admin/payments/schemas";
import { TextareaField } from "@/components/forms/field";
import { applyActionErrors, FormRootError, useZodForm } from "@/components/forms/form";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toaster";

/** Closes one reconciliation difference with a note saying how it was settled. */
export function ResolveItemForm({ itemId, reference }: { itemId: string; reference: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const form = useZodForm(resolveItemSchema, { defaultValues: { itemId, note: "" } });

  const submit = form.handleSubmit((values) =>
    new Promise<void>((resolve) => {
      start(async () => {
        try {
          const result = await resolveReconciliationItemAction({ ...values, itemId });
          if (!result.ok) {
            applyActionErrors(form, result);
            return;
          }
          toast.success(`Difference on ${reference} resolved.`);
          form.reset({ itemId, note: "" });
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
      <TextareaField
        form={form}
        name="note"
        label="How was it resolved?"
        required
        maxLength={400}
        rows={2}
        placeholder="For example: webhook was missed; payment verified and order confirmed."
      />
      <FormRootError form={form} />
      <div>
        <Button type="submit" variant="secondary" loading={pending} fullWidth className="xs:w-auto">
          <Check aria-hidden="true" />
          Mark resolved
        </Button>
      </div>
    </form>
  );
}
