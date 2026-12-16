"use client";

import { Play } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { runReconciliationRangeAction } from "@/modules/payments/staff-actions";
import { MAX_RECONCILIATION_DAYS, reconciliationRangeSchema } from "@/components/admin/payments/schemas";
import { TextField } from "@/components/forms/field";
import { applyActionErrors, FormRootError, useZodForm } from "@/components/forms/form";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toaster";

/** Runs a reconciliation over a range of Lagos days, today by default. */
export function ReconciliationRunForm({ today }: { today: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const form = useZodForm(reconciliationRangeSchema, { defaultValues: { from: today, to: today } });
  const from = form.watch("from");

  const submit = form.handleSubmit((values) =>
    new Promise<void>((resolve) => {
      start(async () => {
        try {
          const result = await runReconciliationRangeAction(values);
          if (!result.ok) {
            applyActionErrors(form, result);
            return;
          }
          if (!result.data.ok) toast.error("The run did not finish. Its error is shown in the list of runs.");
          else if (result.data.issues === 0) toast.success("Reconciliation finished. No new differences.");
          else toast.success(`Reconciliation finished. ${result.data.issues} new ${result.data.issues === 1 ? "difference" : "differences"} to resolve.`);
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
    <form onSubmit={submit} noValidate className="grid min-w-0 gap-4">
      <div className="grid min-w-0 gap-4 xs:grid-cols-2">
        <TextField form={form} name="from" type="date" label="First day" required max={today} />
        <TextField form={form} name="to" type="date" label="Last day" required min={from || undefined} max={today} hint={`Up to ${MAX_RECONCILIATION_DAYS} days.`} />
      </div>
      <FormRootError form={form} />
      <div>
        <Button type="submit" loading={pending} fullWidth className="xs:w-auto">
          <Play aria-hidden="true" />
          Run now
        </Button>
      </div>
    </form>
  );
}
