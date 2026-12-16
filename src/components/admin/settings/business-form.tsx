"use client";

import { formatPhone } from "@/lib/phone";
import type { BusinessSettings } from "@/modules/settings/types";
import { saveBusinessSettingsAction } from "@/modules/settings/actions";
import { FormGrid, TextField } from "@/components/forms/field";
import { useZodForm } from "@/components/forms/form";
import { Alert } from "@/components/ui/alert";
import { FormSection } from "@/components/admin/catalog/shared";
import { businessFormSchema, type BusinessFormValues } from "@/components/admin/settings/schemas";
import { SettingsFormPanel, useSettingsSave, type SettingsChangeView } from "@/components/admin/settings/settings-form";

function toFormValues(business: BusinessSettings): BusinessFormValues {
  return {
    name: business.name,
    tagline: business.tagline,
    email: business.email,
    phone: business.phone ? formatPhone(business.phone) : "",
    whatsapp: business.whatsapp ? formatPhone(business.whatsapp) : "",
    addressLine: business.addressLine,
    city: business.city,
    state: business.state,
    country: business.country,
    mapUrl: business.mapUrl,
    instagram: business.instagram,
    facebook: business.facebook,
    tiktok: business.tiktok,
    x: business.x,
  };
}

/** Name, contact details, address and social links: shown on the website, receipts and emails. */
export function BusinessForm({ value, change }: { value: BusinessSettings; change: SettingsChangeView }) {
  const form = useZodForm(businessFormSchema, { defaultValues: toFormValues(value) });
  const { submit, pending, savedAt } = useSettingsSave(form, (values) => saveBusinessSettingsAction(values), { success: "Business details saved", toFormValues });

  return (
    <SettingsFormPanel
      form={form}
      title="Business details"
      description="How customers find and contact you. These appear in the website footer, the contact page, receipts and emails."
      onSubmit={submit}
      pending={pending}
      savedAt={savedAt}
      change={change}
      notice={
        value.isPlaceholder ? (
          <Alert tone="warning" title="These are still the sample details">
            The website hides the phone number, email and address until you save your own. Saving this form marks the details as real: they appear in the footer, on the contact page and on receipts, and the dashboard reminder goes away.
          </Alert>
        ) : null
      }
    >
      <FormSection title="Name" description="Shown in the website footer, on receipts, in emails and to search engines.">
        <FormGrid>
          <TextField form={form} name="name" label="Business name" required autoComplete="organization" />
          <TextField form={form} name="tagline" label="Tagline" optional hint="A short line shown after the name at the foot of every page and given to search engines." />
        </FormGrid>
      </FormSection>

      <FormSection title="Contact" description="Customers see these in the footer and on the contact page. Leave a field empty to hide it.">
        <FormGrid>
          <TextField form={form} name="phone" label="Phone number" optional type="tel" inputMode="tel" autoComplete="tel" placeholder="0803 123 4567" hint="Customers can tap it to call." />
          <TextField form={form} name="whatsapp" label="WhatsApp number" optional type="tel" inputMode="tel" placeholder="0803 123 4567" hint="Opens a WhatsApp chat with you." />
          <TextField
            form={form}
            name="email"
            label="Email address"
            optional
            type="email"
            inputMode="email"
            autoComplete="email"
            className="sm:col-span-2"
            hint="Shown to customers. Staff alerts also go here when no alert recipients are set on the Notifications tab."
          />
        </FormGrid>
      </FormSection>

      <FormSection title="Address" description="Printed on receipts and shown on the contact page. Pickup addresses are set on the Pickup locations tab.">
        <FormGrid>
          <TextField form={form} name="addressLine" label="Street address" optional autoComplete="street-address" className="sm:col-span-2" />
          <TextField form={form} name="city" label="Town or city" optional autoComplete="address-level2" />
          <TextField form={form} name="state" label="State" optional autoComplete="address-level1" />
          <TextField form={form} name="country" label="Country" optional autoComplete="country-name" />
          <TextField form={form} name="mapUrl" label="Map link" optional type="url" inputMode="url" placeholder="https://maps.google.com/…" hint="A Google Maps link starting with https://. The contact page links to it for directions; without one it searches for the address." />
        </FormGrid>
      </FormSection>

      <FormSection title="Social media" description="Full links to your pages, starting with https://. Each one appears as a link in the website footer.">
        <FormGrid>
          <TextField form={form} name="instagram" label="Instagram" optional type="url" inputMode="url" placeholder="https://instagram.com/…" />
          <TextField form={form} name="facebook" label="Facebook" optional type="url" inputMode="url" placeholder="https://facebook.com/…" />
          <TextField form={form} name="tiktok" label="TikTok" optional type="url" inputMode="url" placeholder="https://tiktok.com/@…" />
          <TextField form={form} name="x" label="X (Twitter)" optional type="url" inputMode="url" placeholder="https://x.com/…" />
        </FormGrid>
      </FormSection>
    </SettingsFormPanel>
  );
}
