"use client";

import type { OrderPreparationSettings } from "@/modules/settings/types";
import { saveOrderPreparationSettingsAction } from "@/modules/settings/actions";
import { ControlledField, FormGrid, SwitchField, TextField } from "@/components/forms/field";
import { useZodForm } from "@/components/forms/form";
import { TimeInput } from "@/components/forms/time-input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { FormSection } from "@/components/admin/catalog/shared";
import { preparationFormSchema, type PreparationFormValues } from "@/components/admin/settings/schemas";
import { SettingsFormPanel, useSettingsSave, type SettingsChangeView } from "@/components/admin/settings/settings-form";

const NO_CUTOFF = 1440;
const DEFAULT_CUTOFF = 17 * 60;

function toFormValues(prep: OrderPreparationSettings): PreparationFormValues {
  return { ...prep };
}

/** Cut-offs, same-day orders, how far ahead customers may book, and how long unpaid orders are held. */
export function PreparationForm({ value, change }: { value: OrderPreparationSettings; change: SettingsChangeView }) {
  const form = useZodForm(preparationFormSchema, { defaultValues: toFormValues(value) });
  const { submit, pending, savedAt } = useSettingsSave(form, (values) => saveOrderPreparationSettingsAction(values), { success: "Order preparation settings saved", toFormValues });
  const cutoff = form.watch("dailyCutoffMinutes");
  const sameDay = form.watch("sameDayEnabled");
  const noCutoff = cutoff >= NO_CUTOFF;

  return (
    <SettingsFormPanel
      form={form}
      title="Order preparation"
      description="How much notice the kitchen needs. Checkout uses these, together with each product's lead time, to decide which dates customers can choose. Times are Lagos time."
      onSubmit={submit}
      pending={pending}
      savedAt={savedAt}
      change={change}
    >
      <FormSection title="Daily cut-off" description="Orders placed after the cut-off are treated as placed the next morning, so their earliest date moves back a day.">
        <div className="flex min-w-0 items-start gap-3 py-1.5">
          <Checkbox
            id="prep-no-cutoff"
            checked={noCutoff}
            onCheckedChange={(checked) => form.setValue("dailyCutoffMinutes", checked === true ? NO_CUTOFF : DEFAULT_CUTOFF, { shouldDirty: true, shouldValidate: true })}
          />
          <Label htmlFor="prep-no-cutoff" className="leading-5">
            No cut-off: count every order from the moment it is placed
          </Label>
        </div>
        {noCutoff ? null : (
          <ControlledField form={form} name="dailyCutoffMinutes" label="Cut-off time" hint="For example 5:00 PM: an order placed at 6:00 PM counts from the next morning." className="max-w-xs">
            {({ field, id, aria }) => <TimeInput ref={field.ref} id={id} value={field.value} onChange={field.onChange} onBlur={field.onBlur} {...aria} />}
          </ControlledField>
        )}
      </FormSection>

      <FormSection title="Same-day orders" description="Only products marked as same-day qualify, and only in delivery zones that allow it.">
        <SwitchField form={form} name="sameDayEnabled" label="Take same-day orders" hint="When this is off, the earliest date any customer can choose is tomorrow." />
        {sameDay ? (
          <ControlledField form={form} name="sameDayCutoffMinutes" label="Latest time to place a same-day order" hint="After this time, same-day is no longer offered for that day." className="max-w-xs">
            {({ field, id, aria }) => <TimeInput ref={field.ref} id={id} value={Math.min(field.value, 1439)} onChange={field.onChange} onBlur={field.onBlur} {...aria} />}
          </ControlledField>
        ) : null}
      </FormSection>

      <FormSection title="Booking window">
        <FormGrid>
          <TextField form={form} name="maxDaysAhead" label="How far ahead customers can book (days)" type="number" inputMode="numeric" min={1} max={365} step={1} hint="Dates further away than this are not offered at checkout. 1 to 365." />
          <TextField form={form} name="customOrderMinNoticeDays" label="Notice needed for custom cakes (days)" type="number" inputMode="numeric" min={0} max={120} step={1} hint="The earliest celebration date a custom-cake request can ask for. 0 to 120." />
          <TextField
            form={form}
            name="orderExpiryMinutes"
            label="How long an unpaid order is held (minutes)"
            type="number"
            inputMode="numeric"
            min={10}
            max={10080}
            step={1}
            className="sm:col-span-2"
            hint="An order that is not paid in this time expires, and its stock and delivery slot are released for other customers. 10 to 10,080 (7 days)."
          />
        </FormGrid>
      </FormSection>
    </SettingsFormPanel>
  );
}
