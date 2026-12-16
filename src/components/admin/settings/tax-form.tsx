"use client";

import { formatMoney, percentOf } from "@/lib/money";
import { TAX_MODES, type TaxMode, type TaxSettings } from "@/modules/settings/types";
import { saveTaxSettingsAction } from "@/modules/settings/actions";
import { Controller } from "react-hook-form";
import { FormGrid, TextField } from "@/components/forms/field";
import { useZodForm } from "@/components/forms/form";
import { Alert } from "@/components/ui/alert";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { FormSection } from "@/components/admin/catalog/shared";
import { taxFormSchema, type TaxFormValues } from "@/components/admin/settings/schemas";
import { SettingsFormPanel, useSettingsSave, type SettingsChangeView } from "@/components/admin/settings/settings-form";

const MODE_TEXT: Record<TaxMode, { label: string; hint: string }> = {
  off: { label: "No tax", hint: "Prices are final. No tax line appears at checkout or on receipts." },
  inclusive: { label: "Prices already include tax", hint: "Customers pay the listed price. Checkout and receipts show how much of it is tax." },
  exclusive: { label: "Add tax at checkout", hint: "Tax is added on top of the listed prices, so customers pay more than the price shown on the product." },
};

/** An example of what a ₦10,000 order costs under the chosen mode, worked out like checkout does. */
function example(mode: TaxMode, rate: number, label: string): string {
  const price = 1_000_000;
  if (mode === "off" || !(rate > 0)) return `A ${formatMoney(price)} order costs ${formatMoney(price)}.`;
  if (mode === "exclusive") {
    const tax = percentOf(price, rate);
    return `A ${formatMoney(price)} order costs ${formatMoney(price + tax)}, including ${formatMoney(tax)} ${label || "tax"}.`;
  }
  const included = Math.floor((price * rate * 100 + (100 + rate) * 50) / ((100 + rate) * 100));
  return `A ${formatMoney(price)} order costs ${formatMoney(price)}, of which ${formatMoney(included)} is ${label || "tax"}.`;
}

/** Whether tax applies, its rate and its name. */
export function TaxForm({ value, change }: { value: TaxSettings; change: SettingsChangeView }) {
  const form = useZodForm(taxFormSchema, { defaultValues: { ...value } satisfies TaxFormValues });
  const { submit, pending, savedAt } = useSettingsSave(form, (values) => saveTaxSettingsAction(values), { success: "Tax settings saved", toFormValues: (saved) => ({ ...saved }) });
  const mode = form.watch("mode");
  const rate = form.watch("ratePercent");
  const label = form.watch("label");

  return (
    <SettingsFormPanel
      form={form}
      title="Tax"
      description="How tax such as VAT is shown and charged. Orders already placed keep the tax they were charged."
      onSubmit={submit}
      pending={pending}
      savedAt={savedAt}
      change={change}
    >
      <FormSection title="How tax applies">
        <Controller
          control={form.control}
          name="mode"
          render={({ field }) => (
            <RadioGroup value={field.value} onValueChange={field.onChange} aria-label="How tax applies" className="gap-4">
              {TAX_MODES.map((option) => (
                <div key={option} className="flex min-w-0 items-start gap-3">
                  <RadioGroupItem value={option} id={`tax-mode-${option}`} className="mt-0.5" />
                  <div className="min-w-0">
                    <Label htmlFor={`tax-mode-${option}`} className="leading-5">
                      {MODE_TEXT[option].label}
                    </Label>
                    <p className="text-sm text-muted">{MODE_TEXT[option].hint}</p>
                  </div>
                </div>
              ))}
            </RadioGroup>
          )}
        />
      </FormSection>

      {mode === "off" ? null : (
        <FormSection title="Rate and name">
          <FormGrid>
            <TextField form={form} name="ratePercent" label="Tax rate (%)" type="number" inputMode="decimal" min={0} max={50} step={0.01} hint="For example 7.5 for Nigerian VAT. 0 to 50." />
            <TextField form={form} name="label" label="Name shown to customers" hint="For example VAT. Shown on the checkout total and receipts." />
          </FormGrid>
        </FormSection>
      )}

      <Alert tone="info" title="Example">
        {example(mode, typeof rate === "number" ? rate : 0, label)}
      </Alert>
    </SettingsFormPanel>
  );
}
