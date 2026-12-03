"use client";

import { Ban } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { formatMoney } from "@/lib/money";
import { cancelOrderAction } from "@/modules/orders/admin-actions";
import { cancelOrderSchema } from "@/components/admin/orders/schemas";
import { CheckboxField, ControlledField, TextareaField } from "@/components/forms/field";
import { applyActionErrors, FormRootError, useZodForm } from "@/components/forms/form";
import { PasswordInput } from "@/components/forms/password-input";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toaster";

export interface CancelOrderDialogProps {
  orderId: string;
  orderNumber: string;
  version: number;
  /** Money received and not yet refunded on successful payments. */
  refundable: number;
  /** Whether the order was confirmed (stock already sold) rather than still awaiting payment. */
  wasConfirmed: boolean;
  canRefund: boolean;
}

/** Cancels an order with a reason, optionally returning stock and refunding what was paid. */
export function CancelOrderDialog({ orderId, orderNumber, version, refundable, wasConfirmed, canRefund }: CancelOrderDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const form = useZodForm(cancelOrderSchema, { defaultValues: { orderId, expectedVersion: version, reason: "", restock: false, refund: false, password: "" } });
  const refund = form.watch("refund");

  const submit = form.handleSubmit((values) =>
    new Promise<void>((resolve) => {
      start(async () => {
        try {
          const result = await cancelOrderAction({ ...values, orderId, expectedVersion: version });
          if (!result.ok) {
            if (result.code === "conflict") {
              toast.error(result.message);
              setOpen(false);
              router.refresh();
            } else {
              applyActionErrors(form, result);
            }
            return;
          }
          const sent = result.data.refunds.reduce((total, item) => total + item.amount, 0);
          toast.success(sent > 0 ? `Order ${orderNumber} cancelled. Refund of ${formatMoney(sent)} ${result.data.refunds.every((item) => item.status === "PROCESSED") ? "recorded" : "started"}.` : `Order ${orderNumber} cancelled.`);
          if (result.data.refundProblems.length) toast.error(`Some refunds could not be started: ${result.data.refundProblems.join("; ")}. Refund them from the payment page.`, { duration: 15000 });
          setOpen(false);
          form.reset();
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
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (pending) return;
        setOpen(value);
        if (!value) form.reset({ orderId, expectedVersion: version, reason: "", restock: false, refund: false, password: "" });
      }}
    >
      <DialogTrigger asChild>
        <Button variant="destructive" fullWidth>
          <Ban aria-hidden="true" />
          Cancel order
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} noValidate>
          <DialogHeader>
            <DialogTitle>Cancel order {orderNumber}?</DialogTitle>
            <DialogDescription>The customer is emailed with your reason. This cannot be undone.</DialogDescription>
          </DialogHeader>
          <div className="mt-4 grid min-w-0 gap-4">
            <TextareaField form={form} name="reason" label="Reason" required maxLength={400} placeholder="For example: customer asked to cancel; event postponed." />
            {wasConfirmed ? <CheckboxField form={form} name="restock" label="Return stock to the shelf" hint="For items counted in stock that were not made or handed over." /> : null}
            {refundable > 0 && canRefund ? (
              <CheckboxField form={form} name="refund" label={`Refund what was paid (${formatMoney(refundable)})`} hint="Online payments go back through the provider; payments recorded by hand are marked refunded at once." />
            ) : null}
            {refundable > 0 && !canRefund ? <Alert tone="info">{formatMoney(refundable)} was paid. A manager or admin can refund it from the payment.</Alert> : null}
            {refund ? (
              <ControlledField form={form} name="password" label="Your password" required hint="Refunds need your password again.">
                {({ field, id, aria }) => <PasswordInput id={id} autoComplete="current-password" {...aria} name={field.name} ref={field.ref} value={field.value ?? ""} onChange={field.onChange} onBlur={field.onBlur} />}
              </ControlledField>
            ) : null}
            <FormRootError form={form} />
          </div>
          <DialogFooter>
            <Button variant="ghost" disabled={pending} onClick={() => setOpen(false)}>
              Keep the order
            </Button>
            <Button type="submit" variant="destructive" loading={pending} className="bg-danger text-white not-disabled:hover:bg-danger/90">
              Cancel order
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
