"use client";

import { Undo2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { formatMoney } from "@/lib/money";
import { refundPaymentAction } from "@/modules/payments/admin-actions";
import { refundSchema } from "@/components/admin/payments/schemas";
import { ControlledField, TextareaField } from "@/components/forms/field";
import { applyActionErrors, FormRootError, useZodForm } from "@/components/forms/form";
import { MoneyField } from "@/components/forms/money-input";
import { PasswordInput } from "@/components/forms/password-input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toaster";

export interface RefundDialogProps {
  paymentId: string;
  orderNumber: string;
  /** What the server says can still be refunded: received − refunded − refunds in flight. */
  refundable: number;
  /** Money flagged to give back (overpayment, duplicate, closed order); suggested as the amount. */
  refundDue: number;
  /** Payments recorded by staff are refunded by hand: the refund is recorded as done at once. */
  manual: boolean;
}

/**
 * Starts a full or partial refund. The staff member re-enters their password; one idempotency key is
 * made each time the dialog opens, so a double submission returns the first refund instead of a second.
 */
export function RefundDialog({ paymentId, orderNumber, refundable, refundDue, manual }: RefundDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const suggested = refundDue > 0 ? Math.min(refundDue, refundable) : refundable;

  // The same rules as the server, plus the ceiling it reported, so a mistake shows before anything is sent.
  const schema = useMemo(
    () =>
      refundSchema.refine((values) => values.amount <= refundable, {
        message: `At most ${formatMoney(refundable)} can be refunded.`,
        path: ["amount"],
      }),
    [refundable],
  );
  const defaults = { paymentId, amount: suggested, reason: "", password: "", idempotencyKey };
  const form = useZodForm(schema, { defaultValues: defaults });

  const submit = form.handleSubmit((values) =>
    new Promise<void>((resolve) => {
      start(async () => {
        try {
          const result = await refundPaymentAction({ ...values, paymentId, idempotencyKey });
          if (!result.ok) {
            applyActionErrors(form, result);
            return;
          }
          const done = result.data.status === "PROCESSED";
          toast.success(
            done
              ? `Refund of ${formatMoney(values.amount)} recorded on order ${orderNumber}.`
              : `Refund of ${formatMoney(values.amount)} started on order ${orderNumber}. Paystack confirms it shortly.`,
          );
          setOpen(false);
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
        if (value) {
          // A fresh key for each opening: one opening can refund at most once.
          const key = crypto.randomUUID();
          setIdempotencyKey(key);
          form.reset({ ...defaults, idempotencyKey: key });
        }
        setOpen(value);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="destructive" fullWidth className="2xs:w-auto">
          <Undo2 aria-hidden="true" />
          Refund
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} noValidate>
          <DialogHeader>
            <DialogTitle>Refund on order {orderNumber}</DialogTitle>
            <DialogDescription>
              Up to {formatMoney(refundable)} can go back on this payment.{" "}
              {manual
                ? "This payment was received by hand, so give the money back yourself; saving records the refund as done."
                : "The refund is sent through Paystack to the card or account that paid, and the customer is emailed."}
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 grid min-w-0 gap-4">
            <MoneyField form={form} name="amount" label="Amount to refund" required hint={`Up to ${formatMoney(refundable)}.`} />
            <TextareaField form={form} name="reason" label="Reason" required maxLength={400} hint="Shown in the order history and the audit log." placeholder="For example: overpaid by transfer; cake collected without the topper." />
            <ControlledField form={form} name="password" label="Your password" required hint="Refunds need your password again.">
              {({ field, id, aria }) => <PasswordInput id={id} autoComplete="current-password" {...aria} name={field.name} ref={field.ref} value={field.value ?? ""} onChange={field.onChange} onBlur={field.onBlur} />}
            </ControlledField>
            <FormRootError form={form} />
          </div>
          <DialogFooter>
            <Button variant="ghost" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="destructive" loading={pending} className="bg-danger text-white not-disabled:hover:bg-danger/90">
              Refund
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
