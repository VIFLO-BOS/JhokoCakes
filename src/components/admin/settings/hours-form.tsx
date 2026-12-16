"use client";

import { Controller } from "react-hook-form";
import { formatSlot, WEEKDAY_NAMES } from "@/lib/dates";
import type { HoursSettings } from "@/modules/settings/types";
import { saveHoursSettingsAction } from "@/modules/settings/actions";
import { ControlledField } from "@/components/forms/field";
import { useZodForm } from "@/components/forms/form";
import { TimeInput } from "@/components/forms/time-input";
import { Alert } from "@/components/ui/alert";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { hoursFormSchema, type HoursFormValues } from "@/components/admin/settings/schemas";
import { SettingsFormPanel, useSettingsSave, type SettingsChangeView } from "@/components/admin/settings/settings-form";

/** Monday first, as people read a week; the stored list stays Sunday (0) to Saturday (6). */
const DISPLAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

function toFormValues(hours: HoursSettings): HoursFormValues {
  const byDay = new Map(hours.days.map((day) => [day.day, day]));
  return { days: [0, 1, 2, 3, 4, 5, 6].map((day) => byDay.get(day) ?? { day, closed: true, open: 540, close: 1080 }) };
}

/** Opening hours for each day of the week, in Lagos time. */
export function HoursForm({ value, change, slotsConfigured }: { value: HoursSettings; change: SettingsChangeView; slotsConfigured: { delivery: boolean; pickup: boolean } }) {
  const form = useZodForm(hoursFormSchema, { defaultValues: toFormValues(value) });
  const { submit, pending, savedAt } = useSettingsSave(form, (values) => saveHoursSettingsAction(values), { success: "Opening hours saved", toFormValues });
  const days = form.watch("days");
  const bothHaveSlots = slotsConfigured.delivery && slotsConfigured.pickup;

  return (
    <SettingsFormPanel
      form={form}
      title="Opening hours"
      description="When the shop is open, in Lagos time. Shown on the contact page and the delivery page, and given to search engines."
      onSubmit={submit}
      pending={pending}
      savedAt={savedAt}
      change={change}
      notice={
        <Alert tone="neutral">
          {bothHaveSlots
            ? "Checkout offers the delivery and pickup times set on the Time slots tab, so changing these hours does not change the times customers can choose."
            : `No ${!slotsConfigured.delivery && !slotsConfigured.pickup ? "delivery or pickup" : !slotsConfigured.delivery ? "delivery" : "pickup"} time slots are switched on, so checkout offers these opening hours as one window for ${!slotsConfigured.delivery && !slotsConfigured.pickup ? "both" : !slotsConfigured.delivery ? "delivery" : "pickup"}. A closed day here cannot be chosen.`}
        </Alert>
      }
    >
      <ul className="grid min-w-0 gap-3" aria-label="Opening hours by day">
        {DISPLAY_ORDER.map((weekday) => {
          const index = weekday;
          const name = WEEKDAY_NAMES[weekday];
          const day = days[index];
          const closed = day?.closed ?? false;
          return (
            <li key={weekday} className="min-w-0 rounded-panel border border-line p-4">
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <div className="min-w-0">
                  <p className="font-semibold text-espresso">{name}</p>
                  <p className="text-sm text-muted">{closed || !day ? "Closed all day" : formatSlot(day.open, day.close)}</p>
                </div>
                <Controller
                  control={form.control}
                  name={`days.${index}.closed`}
                  render={({ field }) => (
                    <div className="flex items-center gap-3">
                      <Label htmlFor={`hours-open-${weekday}`} className="text-sm">
                        {field.value ? "Closed" : "Open"}
                        <span className="sr-only"> on {name}</span>
                      </Label>
                      <Switch id={`hours-open-${weekday}`} ref={field.ref} checked={!field.value} onCheckedChange={(open) => field.onChange(!open)} onBlur={field.onBlur} />
                    </div>
                  )}
                />
              </div>
              {closed ? null : (
                <div className="mt-4 grid min-w-0 gap-4 2xs:grid-cols-2">
                  <ControlledField form={form} name={`days.${index}.open`} label={<>Opens<span className="sr-only"> on {name}</span></>} id={`hours-${weekday}-open`}>
                    {({ field, id, aria }) => <TimeInput ref={field.ref} id={id} value={field.value} onChange={field.onChange} onBlur={field.onBlur} {...aria} />}
                  </ControlledField>
                  <ControlledField form={form} name={`days.${index}.close`} label={<>Closes<span className="sr-only"> on {name}</span></>} id={`hours-${weekday}-close`}>
                    {({ field, id, aria }) => <TimeInput ref={field.ref} endOfDay id={id} value={field.value} onChange={field.onChange} onBlur={field.onBlur} {...aria} />}
                  </ControlledField>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </SettingsFormPanel>
  );
}
