"use client";

import { Clock, Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { formatSlot, WEEKDAY_NAMES } from "@/lib/dates";
import { pluralise } from "@/lib/utils";
import type { FulfilmentMethodValue } from "@/modules/scheduling/types";
import { deleteTimeSlotAction, saveTimeSlotAction } from "@/modules/scheduling/actions";
import { ControlledField, FormGrid, SelectField, SwitchField, TextField } from "@/components/forms/field";
import { useZodForm } from "@/components/forms/form";
import { TimeInput } from "@/components/forms/time-input";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, PanelHeader } from "@/components/ui/card";
import { ConfirmAction } from "@/components/admin/catalog/shared";
import { EditorDialog, useEditorSave } from "@/components/admin/settings/editor-dialog";
import { slotFormSchema, type SlotFormValues } from "@/components/admin/settings/schemas";

export type SlotView = { id: string; method: FulfilmentMethodValue; dayOfWeek: number; start: number; end: number; capacity: number; isActive: boolean };

/** Monday first, as people read a week. */
const WEEK = [1, 2, 3, 4, 5, 6, 0] as const;
const METHOD_WORD: Record<FulfilmentMethodValue, string> = { DELIVERY: "delivery", PICKUP: "pickup" };
const DAY_OPTIONS = WEEK.map((day) => ({ value: String(day), label: WEEKDAY_NAMES[day] }));
const METHOD_OPTIONS = [
  { value: "DELIVERY", label: "Delivery" },
  { value: "PICKUP", label: "Pickup" },
];

function toFormValues(slot: SlotView | null, method: FulfilmentMethodValue, day: number): SlotFormValues {
  if (!slot) return { method, dayOfWeek: day, start: 600, end: 780, capacity: 6, isActive: true };
  return { method: slot.method, dayOfWeek: slot.dayOfWeek, start: slot.start, end: slot.end, capacity: slot.capacity, isActive: slot.isActive };
}

function SlotDialog({ slot, method, day, open, onOpenChange }: { slot: SlotView | null; method: FulfilmentMethodValue; day: number; open: boolean; onOpenChange: (open: boolean) => void }) {
  const form = useZodForm(slotFormSchema, { defaultValues: toFormValues(slot, method, day) });
  const { submit, pending } = useEditorSave(form, (data) => saveTimeSlotAction({ id: slot?.id ?? null, data }), {
    success: slot ? "Time slot saved" : "Time slot added",
    onDone: () => onOpenChange(false),
  });

  return (
    <EditorDialog
      open={open}
      onOpenChange={onOpenChange}
      title={slot ? "Edit time slot" : "Add a time slot"}
      description={
        slot
          ? "Orders already booked keep their time. Places are counted by the window's times, so changing them starts a fresh count for the new times."
          : "A window customers can choose at checkout on this day every week, in Lagos time. Windows on the same day cannot overlap."
      }
      form={form}
      onSubmit={submit}
      pending={pending}
      saveLabel={slot ? "Save slot" : "Add slot"}
    >
      <FormGrid>
        <SelectField form={form} name="method" label="For" options={METHOD_OPTIONS} />
        <SelectField form={form} name="dayOfWeek" label="Day" options={DAY_OPTIONS} registerOptions={{ setValueAs: (value: unknown) => Number(value) }} />
        <ControlledField form={form} name="start" label="From">
          {({ field, id, aria }) => <TimeInput ref={field.ref} id={id} value={field.value} onChange={field.onChange} onBlur={field.onBlur} {...aria} />}
        </ControlledField>
        <ControlledField form={form} name="end" label="Until">
          {({ field, id, aria }) => <TimeInput ref={field.ref} endOfDay id={id} value={field.value} onChange={field.onChange} onBlur={field.onBlur} {...aria} />}
        </ControlledField>
      </FormGrid>
      <TextField form={form} name="capacity" label="Most orders in this window" type="number" inputMode="numeric" min={1} max={1000} step={1} hint="Once this many orders are booked for a date, the window shows as fully booked." />
      <SwitchField form={form} name="isActive" label="Offer this window at checkout" hint="Switch off to stop taking new bookings in it without deleting it." />
    </EditorDialog>
  );
}

function SlotRow({ slot, lastActive }: { slot: SlotView; lastActive: boolean }) {
  const [editing, setEditing] = useState(false);
  const label = `${formatSlot(slot.start, slot.end)} on ${WEEKDAY_NAMES[slot.dayOfWeek]}`;
  return (
    <li className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
      <div className="min-w-0 flex-1 basis-40">
        <p className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="font-medium whitespace-nowrap text-espresso tabular-nums">{formatSlot(slot.start, slot.end)}</span>
          {slot.isActive ? null : (
            <Badge tone="neutral" size="sm">
              Not offered
            </Badge>
          )}
        </p>
        <p className="text-sm text-muted">Up to {pluralise(slot.capacity, "order")}</p>
      </div>
      <div className="flex shrink-0 gap-1">
        <Button variant="ghost" size="icon" aria-label={`Edit ${label}`} onClick={() => setEditing(true)}>
          <Pencil aria-hidden="true" />
        </Button>
        <ConfirmAction
          trigger={
            <Button variant="ghost" size="icon" aria-label={`Delete ${label}`} className="text-danger">
              <Trash2 aria-hidden="true" />
            </Button>
          }
          title="Delete this time slot?"
          description={
            lastActive
              ? `This is the last ${METHOD_WORD[slot.method]} window that is switched on. Without any, checkout offers your opening hours as one window on each open day instead. Orders already booked keep their time.`
              : `Customers will no longer be able to choose ${label} for ${METHOD_WORD[slot.method]}. Orders already booked keep their time.`
          }
          confirmLabel="Delete slot"
          action={() => deleteTimeSlotAction({ id: slot.id })}
          success="Time slot deleted"
        />
      </div>
      {editing ? <SlotDialog slot={slot} method={slot.method} day={slot.dayOfWeek} open onOpenChange={setEditing} /> : null}
    </li>
  );
}

/** Delivery or pickup windows for each day of the week. */
export function TimeSlots({ slots, method, methodTabs }: { slots: SlotView[]; method: FulfilmentMethodValue; methodTabs: ReactNode }) {
  const [adding, setAdding] = useState<number | null>(null);
  const forMethod = slots.filter((slot) => slot.method === method);
  const active = forMethod.filter((slot) => slot.isActive);
  const word = METHOD_WORD[method];

  return (
    <Panel>
      <PanelHeader
        title="Time slots"
        description="The windows customers choose from at checkout, for each day of the week, in Lagos time. Each window takes a limited number of orders per date."
        action={
          <Button onClick={() => setAdding(1)}>
            <Plus aria-hidden="true" />
            Add a slot
          </Button>
        }
      />
      <div className="grid min-w-0 gap-4">
        {methodTabs}
        {active.length === 0 ? (
          <Alert tone="info" title={`No ${word} windows are switched on`}>
            Checkout offers your opening hours (Opening hours tab) as one {word} window on each open day, with no limit on orders. Add a window to control the times and how many orders each takes.
          </Alert>
        ) : null}
        <div className="grid min-w-0 gap-3">
          {WEEK.map((day) => {
            const daySlots = forMethod.filter((slot) => slot.dayOfWeek === day).sort((a, b) => a.start - b.start);
            return (
              <section key={day} aria-labelledby={`slots-day-${day}`} className="min-w-0 rounded-panel border border-line px-4 pt-3 pb-1">
                <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-1">
                  <h3 id={`slots-day-${day}`} className="font-semibold text-espresso">
                    {WEEKDAY_NAMES[day]}
                  </h3>
                  <Button variant="link" size="sm" className="min-h-11" onClick={() => setAdding(day)}>
                    Add<span className="sr-only"> a {word} slot on {WEEKDAY_NAMES[day]}</span>
                  </Button>
                </div>
                {daySlots.length === 0 ? (
                  <p className="flex items-center gap-2 pb-3 text-sm text-muted">
                    <Clock aria-hidden="true" className="size-4 shrink-0" />
                    {active.length === 0 ? "Opening hours apply" : `No ${word} on ${WEEKDAY_NAMES[day]}s`}
                  </p>
                ) : (
                  <ul className="divide-y divide-line">
                    {daySlots.map((slot) => (
                      <SlotRow key={slot.id} slot={slot} lastActive={slot.isActive && active.length === 1} />
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      </div>
      {adding !== null ? <SlotDialog key={adding} slot={null} method={method} day={adding} open onOpenChange={(open) => (open ? undefined : setAdding(null))} /> : null}
    </Panel>
  );
}
