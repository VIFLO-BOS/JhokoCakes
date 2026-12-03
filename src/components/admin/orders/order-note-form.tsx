"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { addOrderNoteAction } from "@/modules/orders/admin-actions";
import { orderNoteSchema } from "@/components/admin/orders/schemas";
import { CheckboxField, TextareaField } from "@/components/forms/field";
import { applyActionErrors, FormRootError, useZodForm } from "@/components/forms/form";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toaster";

/** Adds a note to the order's history: internal by default, or shown to the customer. */
export function OrderNoteForm({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const defaults = { orderId, text: "", visibleToCustomer: false };
  const form = useZodForm(orderNoteSchema, { defaultValues: defaults });

  const submit = form.handleSubmit((values) =>
    new Promise<void>((resolve) => {
      start(async () => {
        try {
          const result = await addOrderNoteAction({ ...values, orderId });
          if (!result.ok) {
            applyActionErrors(form, result);
            return;
          }
          toast.success(values.visibleToCustomer ? "Note added. The customer can see it on their order." : "Internal note added.");
          form.reset(defaults);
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
      <TextareaField form={form} name="text" label="Add a note" maxLength={1000} placeholder="For example: customer called to ask for less sugar in the frosting." />
      <CheckboxField form={form} name="visibleToCustomer" label="Show this note to the customer" hint="It appears in the history on their order page. Internal notes are for staff only." />
      <FormRootError form={form} />
      <div className="flex min-w-0 flex-col 2xs:flex-row">
        <Button type="submit" loading={pending}>
          Add note
        </Button>
      </div>
    </form>
  );
}
