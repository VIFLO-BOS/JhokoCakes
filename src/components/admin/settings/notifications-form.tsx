"use client";

import type { NotificationSettings } from "@/modules/settings/types";
import { saveNotificationSettingsAction } from "@/modules/settings/actions";
import type { EmailSetup } from "@/modules/settings/staff-status";
import { ControlledField, SwitchField, TextField } from "@/components/forms/field";
import { useZodForm } from "@/components/forms/form";
import { TagInput } from "@/components/forms/tag-input";
import { Alert } from "@/components/ui/alert";
import { FormSection } from "@/components/admin/catalog/shared";
import { notificationsFormSchema, type NotificationsFormValues } from "@/components/admin/settings/schemas";
import { SettingsFormPanel, useSettingsSave, type SettingsChangeView } from "@/components/admin/settings/settings-form";

function toFormValues(notifications: NotificationSettings): NotificationsFormValues {
  return { ...notifications, staffRecipients: [...notifications.staffRecipients] };
}

export interface NotificationsFormProps {
  value: NotificationSettings;
  change: SettingsChangeView;
  email: EmailSetup;
  /** The business email from the Business tab, when it is a real (not sample) address. */
  businessEmail: string | null;
}

/** Who receives staff alerts, which alerts are sent, and when customers are asked for a review. */
export function NotificationsForm({ value, change, email, businessEmail }: NotificationsFormProps) {
  const form = useZodForm(notificationsFormSchema, { defaultValues: toFormValues(value) });
  const { submit, pending, savedAt } = useSettingsSave(form, (values) => saveNotificationSettingsAction(values), { success: "Notification settings saved", toFormValues });
  const recipients = form.watch("staffRecipients");
  const fallback = [email.fallbackRecipient, businessEmail].filter((address): address is string => Boolean(address));
  const uniqueFallback = [...new Set(fallback.map((address) => address.toLowerCase()))];

  return (
    <SettingsFormPanel
      form={form}
      title="Notifications"
      description="Emails the shop sends to staff, and the review request customers receive after an order."
      onSubmit={submit}
      pending={pending}
      savedAt={savedAt}
      change={change}
      notice={
        email.transport === "file" ? (
          <Alert tone="info" title="Emails are not being sent from this server">
            No email service is configured, so in development every email is saved as a file in <code>.data/mail</code> instead of being delivered. Set <code>RESEND_API_KEY</code> in the server configuration to send real emails.
          </Alert>
        ) : null
      }
    >
      <FormSection title="Who receives staff alerts" description="New orders, payments that need checking, new custom-cake requests and the low-stock digest go to these addresses.">
        <ControlledField
          form={form}
          name="staffRecipients"
          label="Alert recipients"
          optional
          hint="Type an email address and press Enter or comma to add it. Up to 10."
        >
          {({ field, id, aria }) => (
            <TagInput
              id={id}
              value={field.value}
              onChange={(next) => {
                field.onChange(next);
                if (form.formState.errors.staffRecipients) void form.trigger("staffRecipients");
              }}
              onBlur={field.onBlur}
              max={10}
              placeholder="orders@example.com"
              ariaInvalid={aria["aria-invalid"]}
              ariaDescribedBy={aria["aria-describedby"]}
            />
          )}
        </ControlledField>
        {recipients.length === 0 ? (
          uniqueFallback.length > 0 ? (
            <Alert tone="neutral">
              With no recipients listed, alerts go to <span className="font-medium break-anywhere">{uniqueFallback.join(" and ")}</span>
              {email.fallbackRecipient ? " (the first is set in the server configuration)" : " (the business email)"}.
            </Alert>
          ) : (
            <Alert tone="warning" title="Nobody receives staff alerts">
              Add at least one address, otherwise new-order and payment alerts are not sent to anyone.
            </Alert>
          )
        ) : null}
      </FormSection>

      <FormSection title="Which alerts are sent">
        <div className="grid min-w-0 gap-1">
          <SwitchField form={form} name="newOrder" label="New paid order" hint="Sent when a customer's payment is confirmed." />
          <SwitchField form={form} name="paymentNeedsReview" label="Payment needs checking" hint="Sent when a payment arrives with the wrong amount or cannot be matched, so someone can review it." />
          <SwitchField form={form} name="newInquiry" label="Custom-cake requests and quotations" hint="Sent when a customer submits a custom-cake request or writes on one, and when a quotation is accepted or declined." />
          <SwitchField form={form} name="lowStockDigest" label="Daily low-stock digest" hint="One email a day listing products running low, only when there are any." />
        </div>
      </FormSection>

      <FormSection title="Customer review requests">
        <TextField
          form={form}
          name="reviewRequestDelayDays"
          label="Days after completion to ask for a review"
          type="number"
          inputMode="numeric"
          min={0}
          max={30}
          step={1}
          className="max-w-sm"
          hint="The customer is emailed this many days after their order is marked completed. 0 sends it straight away; up to 30."
        />
      </FormSection>
    </SettingsFormPanel>
  );
}
