"use client";

import { Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { formatSlot } from "@/lib/dates";
import { updateFulfilmentAction } from "@/modules/orders/admin-actions";
import { fulfilmentUpdateSchema, type FulfilmentUpdateInput } from "@/modules/orders/types";
import { Field, FieldGroup, fieldAria, FormGrid, TextareaField, TextField } from "@/components/forms/field";
import { applyActionErrors, FormRootError, useZodForm } from "@/components/forms/form";
import { TimeInput } from "@/components/forms/time-input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { NativeSelect } from "@/components/ui/native-select";
import { toast } from "@/components/ui/toaster";

export interface FulfilmentDialogProps {
  orderNumber: string;
  method: "DELIVERY" | "PICKUP";
  /** Current values, used to fill the form. */
  values: FulfilmentUpdateInput;
  /** Time windows set up for this method (Settings → delivery), offered as quick choices. */
  windows: { start: number; end: number }[];
}

const NO_WINDOW = "none";
const CUSTOM = "custom";

/** Edits when, where and by whom an order is fulfilled. Priced items never change here (ARCHITECTURE §10.3). */
export function FulfilmentDialog({ orderNumber, method, values, windows }: FulfilmentDialogProps) {
  const id = useId();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const form = useZodForm(fulfilmentUpdateSchema, { defaultValues: values });

  const slotStart = form.watch("slotStart");
  const slotEnd = form.watch("slotEnd");
  const currentKey = slotStart !== null && slotStart !== undefined && slotEnd !== null && slotEnd !== undefined ? `${slotStart}-${slotEnd}` : NO_WINDOW;
  const isPreset = (key: string) => key === NO_WINDOW || windows.some((window) => `${window.start}-${window.end}` === key);
  const [custom, setCustom] = useState(() => !isPreset(currentKey));
  const choice = custom ? CUSTOM : currentKey;
  const slotError = form.formState.errors.slotEnd?.message ?? form.formState.errors.slotStart?.message;

  const reset = () => {
    form.reset(values);
    const key = values.slotStart !== null && values.slotEnd !== null ? `${values.slotStart}-${values.slotEnd}` : NO_WINDOW;
    setCustom(!isPreset(key));
  };

  const choose = (value: string) => {
    form.clearErrors(["slotStart", "slotEnd"]);
    if (value === CUSTOM) {
      setCustom(true);
      if (slotStart === null || slotStart === undefined || slotEnd === null || slotEnd === undefined) {
        form.setValue("slotStart", 9 * 60, { shouldDirty: true });
        form.setValue("slotEnd", 12 * 60, { shouldDirty: true });
      }
      return;
    }
    setCustom(false);
    if (value === NO_WINDOW) {
      form.setValue("slotStart", null, { shouldDirty: true });
      form.setValue("slotEnd", null, { shouldDirty: true });
      return;
    }
    const [from, to] = value.split("-").map(Number);
    form.setValue("slotStart", from ?? null, { shouldDirty: true });
    form.setValue("slotEnd", to ?? null, { shouldDirty: true });
  };

  const submit = form.handleSubmit((input) =>
    new Promise<void>((resolve) => {
      start(async () => {
        try {
          const result = await updateFulfilmentAction(input);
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
          toast.success(`Fulfilment details of ${orderNumber} saved.`);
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
        setOpen(value);
        if (value) reset();
      }}
    >
      <DialogTrigger asChild>
        <Button variant="secondary" size="sm" className="min-h-11">
          <Pencil aria-hidden="true" />
          Edit
        </Button>
      </DialogTrigger>
      <DialogContent className="xs:max-w-2xl">
        <form onSubmit={submit} noValidate>
          <DialogHeader>
            <DialogTitle>{method === "DELIVERY" ? "Delivery details" : "Pickup details"}</DialogTitle>
            <DialogDescription>A new date or time is shown in the customer’s order history. Other changes stay internal.</DialogDescription>
          </DialogHeader>

          <div className="mt-5 grid min-w-0 gap-6">
            <FieldGroup legend="When">
              <FormGrid>
                <TextField form={form} name="scheduledDate" type="date" label="Date" required />
                <Field label="Time window" htmlFor={`${id}-window`}>
                  <NativeSelect id={`${id}-window`} value={choice} onChange={(event) => choose(event.target.value)}>
                    <option value={NO_WINDOW}>No set time</option>
                    {windows.map((window) => (
                      <option key={`${window.start}-${window.end}`} value={`${window.start}-${window.end}`}>
                        {formatSlot(window.start, window.end)}
                      </option>
                    ))}
                    <option value={CUSTOM}>Another time…</option>
                  </NativeSelect>
                </Field>
                {custom ? (
                  <>
                    <Field label="From" htmlFor={`${id}-start`} required>
                      <TimeInput id={`${id}-start`} value={slotStart ?? 540} onChange={(minutes) => form.setValue("slotStart", minutes, { shouldDirty: true })} aria-required />
                    </Field>
                    <Field label="Until" htmlFor={`${id}-end`} required error={slotError}>
                      <TimeInput endOfDay id={`${id}-end`} value={slotEnd ?? 720} onChange={(minutes) => form.setValue("slotEnd", minutes, { shouldDirty: true })} aria-required {...fieldAria(`${id}-end`, { error: slotError })} />
                    </Field>
                  </>
                ) : slotError ? (
                  <p role="alert" className="text-sm font-medium text-danger sm:col-span-2">
                    {slotError}
                  </p>
                ) : null}
              </FormGrid>
            </FieldGroup>

            {method === "DELIVERY" ? (
              <>
                <FieldGroup legend="Where" description="Leave the first address line or city empty to keep what is there.">
                  <FormGrid>
                    <TextField form={form} name="recipientName" label="Recipient" autoComplete="off" maxLength={80} />
                    <TextField form={form} name="recipientPhone" type="tel" label="Recipient’s phone" autoComplete="off" maxLength={20} />
                    <TextField form={form} name="line1" label="Address" className="sm:col-span-2" maxLength={160} />
                    <TextField form={form} name="line2" label="Address line 2" optional className="sm:col-span-2" maxLength={160} />
                    <TextField form={form} name="city" label="Area or city" maxLength={80} />
                    <TextField form={form} name="state" label="State" optional maxLength={80} />
                    <TextField form={form} name="landmark" label="Landmark" optional className="sm:col-span-2" maxLength={160} />
                    <TextareaField form={form} name="instructions" label="Delivery instructions" optional className="sm:col-span-2" maxLength={400} />
                  </FormGrid>
                </FieldGroup>
                <FieldGroup legend="Rider">
                  <FormGrid>
                    <TextField form={form} name="riderName" label="Rider’s name" optional autoComplete="off" maxLength={80} />
                    <TextField form={form} name="riderPhone" type="tel" label="Rider’s phone" optional autoComplete="off" maxLength={20} />
                  </FormGrid>
                </FieldGroup>
              </>
            ) : null}

            <TextareaField form={form} name="note" label={method === "DELIVERY" ? "Dispatch note (internal)" : "Pickup note (internal)"} optional maxLength={400} hint="Seen by staff only." />
            <FormRootError form={form} />
          </div>

          <DialogFooter>
            <Button variant="ghost" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              Save details
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
