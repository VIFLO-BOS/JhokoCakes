"use client";

import { CircleCheck } from "lucide-react";
import { formatMoney } from "@/lib/money";
import { acceptReviewedPaymentAction } from "@/modules/payments/admin-actions";
import { ConfirmDialog } from "@/components/data/confirm-dialog";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toaster";
import { useAction } from "@/components/admin/catalog/shared";

export interface AcceptPaymentButtonProps {
  paymentId: string;
  orderNumber: string;
  /** What actually arrived on this payment. */
  received: number;
  /** Whether the order is still waiting for its first sufficient payment. */
  awaitingPayment: boolean;
  /** What the order needs in total to be confirmed (the deposit, or the full total), less what it already has. */
  stillNeededToConfirm: number;
  /** What the order owes in total before this payment is credited. */
  owedBefore: number;
  /** The order is cancelled or expired: accepting credits the money but all of it is flagged to give back. */
  orderClosed: boolean;
}

/** Accepts a payment held for review as a part-payment, after a confirmation that says exactly what happens. */
export function AcceptPaymentButton({ paymentId, orderNumber, received, awaitingPayment, stillNeededToConfirm, owedBefore, orderClosed }: AcceptPaymentButtonProps) {
  const { run } = useAction();
  const confirms = awaitingPayment && received >= stillNeededToConfirm;
  const left = Math.max(0, owedBefore - received);
  const excess = orderClosed ? received : Math.max(0, received - owedBefore);

  const outcome = orderClosed
    ? `${orderNumber} is closed, so it is not reopened.`
    : awaitingPayment
    ? confirms
      ? `That is enough to confirm the order, so ${orderNumber} moves to confirmed and the customer is emailed.`
      : `That is not enough to confirm the order (${formatMoney(stillNeededToConfirm)} is needed), so ${orderNumber} stays awaiting payment until the rest is paid online or recorded by staff.`
    : `It counts towards the balance on ${orderNumber}.`;

  return (
    <ConfirmDialog
      trigger={
        <Button fullWidth className="2xs:w-auto">
          <CircleCheck aria-hidden="true" />
          Accept payment
        </Button>
      }
      title={`Accept ${formatMoney(received)} as a part-payment?`}
      description={
        <>
          The {formatMoney(received)} received is credited to order {orderNumber} and this payment is marked successful. {outcome}{" "}
          {orderClosed ? `All ${formatMoney(received)} will be flagged to give back.` : excess > 0 ? `${formatMoney(excess)} more than the order owes will be flagged to give back.` : left > 0 ? `${formatMoney(left)} will still be owed.` : "Nothing more will be owed."} This cannot be undone; to send the money back instead, refund it.
        </>
      }
      confirmLabel="Accept payment"
      onConfirm={() =>
        run(() => acceptReviewedPaymentAction({ paymentId }), {
          onOk: (data) => toast.success(data.orderConfirmed ? `Payment accepted. Order ${orderNumber} is confirmed.` : `Payment accepted and credited to order ${orderNumber}.`),
        })
      }
    />
  );
}
