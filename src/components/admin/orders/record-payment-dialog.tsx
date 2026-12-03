"use client";

import { Banknote } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { formatMoney } from "@/lib/money";
import { recordManualPaymentAction } from "@/modules/payments/admin-actions";
import { MANUAL_METHOD_LABELS, MANUAL_PAYMENT_METHODS, manualPaymentSchema } from "@/components/admin/payments/schemas";
import { SelectField, TextareaField } from "@/components/forms/field";
import { applyActionErrors, FormRootError, useZodForm } from "@/components/forms/form";
import { MoneyField } from "@/components/forms/money-input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toaster";

export interface RecordPaymentDialogProps {
  orderId: string;
  orderNumber: string;
  /** Everything still owed. The server refuses more than this. */
  balanceDue: number;
  /** What must be paid next: the deposit while the order awaits payment, otherwise the balance. */
  amountDueNow: number;
  awaitingPayment: boolean;
}

const METHOD_OPTIONS = MANUAL_PAYMENT_METHODS.map((value) => ({ value, label: MANUAL_METHOD_LABELS[value] }));

/** Records money received directly (cash, transfer, POS) against an order. */
export function RecordPaymentDialog({ orderId, orderNumber, balanceDue, amountDueNow, awaitingPayment }: RecordPaymentDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const defaults = { orderId, amount: amountDueNow > 0 ? amountDueNow : balanceDue, method: "bank_transfer" as const, note: "" };
  const form = useZodForm(manualPaymentSchema, { defaultValues: defaults });

  const submit = form.handleSubmit((values) =>
    new Promise<void>((resolve) => {
      start(async () => {
        try {
          const result = await recordManualPaymentAction({ ...values, orderId });
          if (!result.ok) {
            applyActionErrors(form, result);
            return;
          }
          toast.success(result.data.orderConfirmed ? `Payment of ${formatMoney(values.amount)} recorded. Order ${orderNumber} is confirmed.` : `Payment of ${formatMoney(values.amount)} recorded on order ${orderNumber}.`);
          setOpen(false);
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
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (pending) return;
        setOpen(value);
        if (!value) form.reset(defaults);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="secondary" fullWidth className="2xs:w-auto">
          <Banknote aria-hidden="true" />
          Record a payment
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} noValidate>
          <DialogHeader>
            <DialogTitle>Record a payment on {orderNumber}</DialogTitle>
            <DialogDescription>
              For money received by cash, bank transfer or card terminal. {formatMoney(balanceDue)} is outstanding
              {awaitingPayment && amountDueNow > 0 && amountDueNow < balanceDue ? `; ${formatMoney(amountDueNow)} confirms the order` : ""}.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 grid min-w-0 gap-4">
            <MoneyField form={form} name="amount" label="Amount received" required hint={`Up to ${formatMoney(balanceDue)}.`} />
            <SelectField form={form} name="method" label="How it was paid" required options={METHOD_OPTIONS} />
            <TextareaField form={form} name="note" label="Note" required maxLength={400} hint="Who paid, when, and any reference from the bank or terminal." placeholder="For example: transfer from Ada Obi, GTBank ref 0123, 3 Dec." />
            <FormRootError form={form} />
          </div>
          <DialogFooter>
            <Button variant="ghost" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              Record payment
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
