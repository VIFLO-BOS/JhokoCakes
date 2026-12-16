"use client";

import { Controller } from "react-hook-form";
import { PAYMENT_CHANNEL_LABELS, PAYMENT_CHANNELS, type PaymentChannel, type PaymentSettings } from "@/modules/settings/types";
import { savePaymentSettingsAction } from "@/modules/settings/actions";
import type { PaymentSetup } from "@/modules/settings/staff-status";
import { FormGrid, TextField } from "@/components/forms/field";
import { useZodForm } from "@/components/forms/form";
import { CopyButton } from "@/components/data/copy-button";
import { DefinitionList } from "@/components/data/definition-list";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Panel, PanelHeader } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { FormSection } from "@/components/admin/catalog/shared";
import { paymentsFormSchema, type PaymentsFormValues } from "@/components/admin/settings/schemas";
import { SettingsFormPanel, useSettingsSave, type SettingsChangeView } from "@/components/admin/settings/settings-form";

const CHANNEL_HINTS: Record<PaymentChannel, string> = {
  card: "Debit and credit cards.",
  bank_transfer: "The customer transfers to a one-time account number.",
  bank: "The customer signs in to their bank account to pay.",
  ussd: "The customer dials a bank code on their phone.",
  qr: "The customer scans a code with their banking app.",
  mobile_money: "Mobile money wallets.",
};

function toFormValues(payments: PaymentSettings): PaymentsFormValues {
  return { channels: [...payments.channels], defaultDepositPercent: payments.defaultDepositPercent, quotationValidityDays: payments.quotationValidityDays };
}

/** What comes from the server's environment. Read only: changing it means changing the deployment's configuration. */
export function PaymentProviderStatus({ setup }: { setup: PaymentSetup }) {
  const keyText = !setup.configured
    ? "Not set"
    : setup.keyMode === "live"
      ? "Set (live key: real payments)"
      : setup.keyMode === "test"
        ? "Set (test key: no real money moves)"
        : "Set";

  return (
    <Panel>
      <PanelHeader
        title="Online payments (Paystack)"
        description="These come from the server's configuration, not from this page. Whoever manages your hosting changes them; the secret key itself is never shown here."
        action={setup.configured ? <Badge tone={setup.simulator ? "info" : "success"}>{setup.simulator ? "Simulator" : "Connected"}</Badge> : <Badge tone="danger">Not set up</Badge>}
      />
      <div className="grid min-w-0 gap-4">
        {!setup.configured ? (
          <Alert tone="danger" title="Customers cannot pay online">
            No Paystack secret key is configured, so checkout cannot take payments and customers are asked to contact you instead. Ask whoever manages your hosting to set <code className="break-anywhere">PAYSTACK_SECRET_KEY</code>, then restart the site. Payments you receive directly can still be recorded on each order.
          </Alert>
        ) : setup.simulator ? (
          <Alert tone="info" title="Development simulator in use">
            Payments go to the local Paystack simulator, not to Paystack. No real money moves. Production refuses to start with the simulator configured.
          </Alert>
        ) : setup.keyMode === "test" ? (
          <Alert tone="warning" title="Test mode">
            A Paystack test key is set. Customers can go through checkout, but no real money is collected. Switch to a live key before launch.
          </Alert>
        ) : null}
        <DefinitionList
          items={[
            { label: "Provider", value: "Paystack" },
            { label: "Secret key", value: keyText },
            { label: "Payment server", value: setup.simulator ? `Local simulator (${setup.simulatorUrl ?? "custom address"})` : "Paystack (api.paystack.co)" },
            {
              label: "Webhook address",
              value: (
                <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                  <code className="min-w-0 break-anywhere">{setup.webhookUrl}</code>
                  <CopyButton value={setup.webhookUrl} label="Copy" size="sm" />
                </span>
              ),
            },
          ]}
        />
        <p className="text-sm text-muted">Enter the webhook address in your Paystack dashboard (Settings, API keys and webhooks) so payments are confirmed even when a customer closes the page before returning to the site.</p>
      </div>
    </Panel>
  );
}

/** Payment methods offered at checkout, and the defaults for custom-order quotations. */
export function PaymentsForm({ value, change }: { value: PaymentSettings; change: SettingsChangeView }) {
  const form = useZodForm(paymentsFormSchema, { defaultValues: toFormValues(value) });
  const { submit, pending, savedAt } = useSettingsSave(form, (values) => savePaymentSettingsAction(values), { success: "Payment settings saved", toFormValues });
  const channelsError = form.formState.errors.channels?.message;

  return (
    <SettingsFormPanel
      form={form}
      title="Payment settings"
      description="Which payment methods customers see on the Paystack page, and the starting values for custom-order quotations."
      onSubmit={submit}
      pending={pending}
      savedAt={savedAt}
      change={change}
    >
      <FormSection title="Ways to pay" description="Paystack only shows the methods that are also switched on in your Paystack account.">
        <Controller
          control={form.control}
          name="channels"
          render={({ field }) => (
            <fieldset className="min-w-0" aria-describedby={channelsError ? "payment-channels-error" : undefined}>
              <legend className="sr-only">Payment methods offered at checkout</legend>
              <div className="grid min-w-0 gap-1 sm:grid-cols-2 sm:gap-x-6">
                {PAYMENT_CHANNELS.map((channel) => {
                  const checked = field.value.includes(channel);
                  return (
                    <div key={channel} className="flex min-w-0 items-start gap-3 py-1.5">
                      <Checkbox
                        id={`channel-${channel}`}
                        checked={checked}
                        aria-invalid={channelsError ? true : undefined}
                        onCheckedChange={(next) => {
                          const set = new Set(field.value);
                          if (next === true) set.add(channel);
                          else set.delete(channel);
                          field.onChange(PAYMENT_CHANNELS.filter((option) => set.has(option)));
                        }}
                        onBlur={field.onBlur}
                      />
                      <div className="min-w-0">
                        <Label htmlFor={`channel-${channel}`} className="leading-5">
                          {PAYMENT_CHANNEL_LABELS[channel]}
                        </Label>
                        <p className="text-sm text-muted">{CHANNEL_HINTS[channel]}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
              {channelsError ? (
                <p id="payment-channels-error" role="alert" className="mt-2 text-sm font-medium text-danger">
                  {channelsError}
                </p>
              ) : null}
            </fieldset>
          )}
        />
      </FormSection>

      <FormSection title="Custom-order quotations" description="Starting values when you prepare a quotation. You can change them on each quotation.">
        <FormGrid>
          <TextField form={form} name="defaultDepositPercent" label="Deposit to confirm (%)" type="number" inputMode="numeric" min={0} max={100} step={1} hint="The deposit the quotation builder suggests, as a share of the total. 0 to 100. You set the actual deposit on each quotation." />
          <TextField form={form} name="quotationValidityDays" label="Quotation open for (days)" type="number" inputMode="numeric" min={1} max={90} step={1} hint="How long the customer has to accept before the quotation expires. 1 to 90." />
        </FormGrid>
      </FormSection>
    </SettingsFormPanel>
  );
}
