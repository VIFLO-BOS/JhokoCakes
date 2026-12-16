"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useOptimistic, useState } from "react";
import { deleteCouponAction, setCouponActiveAction } from "@/modules/promotions/actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ConfirmAction, useAction } from "@/components/admin/catalog/shared";

export interface CouponActionsProps {
  id: string;
  code: string;
  isActive: boolean;
  usedCount: number;
  /** Where to go after deleting (the detail page goes back to the list). */
  afterDelete?: string;
  /** Show "Delete" as text rather than an icon. */
  labelledDelete?: boolean;
}

/** Turn a coupon on or off, and delete it. A used coupon cannot be deleted; the server says so in the dialog. */
export function CouponActions({ id, code, isActive, usedCount, afterDelete, labelledDelete }: CouponActionsProps) {
  const switchId = useId();
  const router = useRouter();
  const { pending, run } = useAction();
  const [on, setOn] = useOptimistic(isActive);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const toggle = (next: boolean) =>
    void run(
      async () => {
        setOn(next);
        return setCouponActiveAction({ id, isActive: next });
      },
      { success: next ? `${code} is on` : `${code} is off. Customers can no longer use it.` },
    );

  return (
    <span className="inline-flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
      <span className="inline-flex min-h-11 items-center gap-2">
        <Switch id={switchId} checked={on} disabled={pending} onCheckedChange={toggle} aria-describedby={`${switchId}-state`} />
        <Label htmlFor={switchId} className="font-normal whitespace-nowrap">
          <span className="sr-only">{code} </span>
          <span id={`${switchId}-state`}>{on ? "On" : "Off"}</span>
        </Label>
      </span>
      {labelledDelete ? (
        <Button variant="destructive" size="sm" className="min-h-11" onClick={() => setConfirmDelete(true)}>
          <Trash2 aria-hidden="true" />
          Delete
        </Button>
      ) : (
        <Button variant="ghost" size="icon" className="text-danger" aria-label={`Delete ${code}`} onClick={() => setConfirmDelete(true)}>
          <Trash2 aria-hidden="true" />
        </Button>
      )}
      <ConfirmAction
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Delete ${code}?`}
        description={
          usedCount > 0
            ? "This code has been used on orders, so the server will refuse to delete it to keep order history intact. Turn it off instead."
            : "The code is removed for good. Anyone who has it will be told it is not valid. This cannot be undone."
        }
        confirmLabel="Delete coupon"
        action={() => deleteCouponAction({ id })}
        success={`${code} deleted`}
        refresh={!afterDelete}
        onDone={afterDelete ? () => router.push(afterDelete) : undefined}
      />
    </span>
  );
}
