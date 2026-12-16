"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import { formatMoney } from "@/lib/money";
import type { OrderStatusValue } from "@/modules/orders/state";
import { changeOrderStatus } from "@/modules/orders/admin-actions";
import { Field } from "@/components/forms/field";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toaster";

export interface NextStatus {
  status: OrderStatusValue;
  label: string;
  /** What the customer is told, shown so staff know what the move sends. */
  customerSees: string;
}

export interface OrderStatusActionsProps {
  orderId: string;
  orderNumber: string;
  version: number;
  next: NextStatus[];
  /** A manager may release an order with a balance outstanding by giving a reason. */
  canOverrideBalance: boolean;
  balanceDue: number;
}

/** One button per permitted next status, each confirmed in a dialog with an optional note. */
export function OrderStatusActions({ orderId, orderNumber, version, next, canOverrideBalance, balanceDue }: OrderStatusActionsProps) {
  // After a move succeeds these buttons still describe the old order until the refreshed page
  // arrives; another click then would only meet a conflict. They wait for the new version.
  const [movedFrom, setMovedFrom] = useState<number | null>(null);
  if (next.length === 0) return null;
  const waiting = movedFrom === version;
  return (
    <div className="flex min-w-0 flex-col gap-2 2xs:flex-row 2xs:flex-wrap">
      {next.map((option, index) => (
        <StatusDialog
          key={option.status}
          option={option}
          primary={index === 0}
          orderId={orderId}
          orderNumber={orderNumber}
          version={version}
          canOverrideBalance={canOverrideBalance}
          balanceDue={balanceDue}
          waiting={waiting}
          onMoved={() => setMovedFrom(version)}
        />
      ))}
    </div>
  );
}

function StatusDialog({
  option,
  primary,
  orderId,
  orderNumber,
  version,
  canOverrideBalance,
  balanceDue,
  waiting,
  onMoved,
}: { option: NextStatus; primary: boolean; waiting: boolean; onMoved: () => void } & Omit<OrderStatusActionsProps, "next">) {
  const id = useId();
  const router = useRouter();
  /** Blocks a second submission before the pending state has rendered. */
  const sending = useRef(false);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);
  /** Set when the server says the order still owes money. */
  const [needsOverride, setNeedsOverride] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const reset = () => {
    setNote("");
    setReason("");
    setReasonError(null);
    setNeedsOverride(false);
    setError(null);
  };

  const submit = () => {
    if (sending.current || waiting) return;
    if (needsOverride && canOverrideBalance && reason.trim().length < 3) {
      setReasonError("Say why the order can go out before it is paid in full.");
      return;
    }
    setError(null);
    sending.current = true;
    start(async () => {
      try {
        let result: Awaited<ReturnType<typeof changeOrderStatus>>;
        try {
          result = await changeOrderStatus({ orderId, to: option.status, expectedVersion: version, note, balanceOverrideReason: needsOverride ? reason : "" });
        } catch {
          setError("We could not reach the server. Check your connection and try again.");
          return;
        }
        if (result.ok) {
          onMoved();
          toast.success(`Order ${orderNumber}: ${option.label.toLowerCase()}`);
          setOpen(false);
          reset();
          router.refresh();
          return;
        }
        if (result.code === "balance_outstanding") {
          setNeedsOverride(true);
          return;
        }
        if (result.code === "conflict") {
          toast.error(result.message);
          setOpen(false);
          reset();
          router.refresh();
          return;
        }
        if (result.fieldErrors?.balanceOverrideReason?.[0]) setReasonError(result.fieldErrors.balanceOverrideReason[0]);
        setError(result.message);
      } finally {
        sending.current = false;
      }
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (pending) return;
        setOpen(value);
        if (!value) reset();
      }}
    >
      <DialogTrigger asChild>
        <Button variant={primary ? "primary" : "secondary"} disabled={waiting}>
          {option.label}
          <ArrowRight aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Move to “{option.label.toLowerCase()}”?</DialogTitle>
          <DialogDescription>
            The customer is emailed: “{option.customerSees}”
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 grid min-w-0 gap-4">
          {needsOverride ? (
            canOverrideBalance ? (
              <Alert tone="warning" title={`${formatMoney(balanceDue)} is still unpaid`}>
                Releasing the order now is recorded with your name and reason in its history.
              </Alert>
            ) : (
              <Alert tone="warning" title={`${formatMoney(balanceDue)} is still unpaid`}>
                The order cannot leave the kitchen until the balance is paid. Ask a manager to release it, or record the payment first.
              </Alert>
            )
          ) : null}

          {needsOverride && canOverrideBalance ? (
            <Field label="Reason for releasing it unpaid" htmlFor={`${id}-reason`} required error={reasonError ?? undefined}>
              <Textarea
                id={`${id}-reason`}
                value={reason}
                maxLength={400}
                aria-required
                aria-invalid={reasonError ? true : undefined}
                aria-describedby={reasonError ? `${id}-reason-error` : undefined}
                onChange={(event) => {
                  setReason(event.target.value);
                  setReasonError(null);
                }}
                placeholder="For example: customer is paying the balance in cash on delivery."
              />
            </Field>
          ) : null}

          {!needsOverride || canOverrideBalance ? (
            <Field label="Note for the order history" htmlFor={`${id}-note`} optional hint="The customer sees this in their order history.">
              <Textarea id={`${id}-note`} value={note} maxLength={400} aria-describedby={`${id}-note-hint`} onChange={(event) => setNote(event.target.value)} />
            </Field>
          ) : null}

          {error ? (
            <Alert tone="danger" role="alert">
              {error}
            </Alert>
          ) : null}
        </div>

        <DialogFooter>
          <Button variant="ghost" disabled={pending} onClick={() => setOpen(false)}>
            {needsOverride && !canOverrideBalance ? "Close" : "Cancel"}
          </Button>
          {!needsOverride || canOverrideBalance ? (
            <Button loading={pending} onClick={submit}>
              {needsOverride ? "Release unpaid" : `Move to ${option.label.toLowerCase()}`}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
