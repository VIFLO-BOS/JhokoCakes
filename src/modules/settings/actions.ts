"use server";

import { z } from "zod";
import { formatMinutes, WEEKDAY_NAMES } from "@/lib/dates";
import { normalisePhone } from "@/lib/phone";
import { errors, type FieldErrors } from "@/lib/result";
import { action } from "@/server/action";
import { audit } from "@/server/audit";
import { RATE_LIMITS } from "@/server/rate-limit";
import { getSettingsFresh, updateSettings } from "@/modules/settings";
import {
  businessSettingsSchema,
  hoursSettingsSchema,
  notificationSettingsSchema,
  orderPreparationSettingsSchema,
  paymentSettingsSchema,
  taxSettingsSchema,
  type SettingsKey,
  type SettingsMap,
} from "@/modules/settings/types";

/** Business settings. All need `settings:write` (the owner). Each save is validated against its own schema. */

const write = { access: "settings:write", rateLimit: RATE_LIMITS.staffWrite } as const;

const LABELS: Record<SettingsKey, string> = {
  business: "business details",
  hours: "opening hours",
  orderPreparation: "order preparation settings",
  tax: "tax settings",
  payments: "payment settings",
  notifications: "notification settings",
};

async function save<K extends SettingsKey>(key: K, value: SettingsMap[K], actor: Parameters<typeof audit>[0]["actor"], ip: string): Promise<SettingsMap[K]> {
  const before = await getSettingsFresh(key);
  const saved = await updateSettings(key, value, actor?.id ?? null);
  await audit({ actor, action: `settings.${key}.update`, entityType: "settings", entityId: key, summary: `Updated ${LABELS[key]}`, changes: { from: before, to: saved }, ip });
  return saved;
}

/** Secure links only: the footer and contact page show nothing else, so an http:// link would silently disappear. */
function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

export const saveBusinessSettingsAction = action({ name: "settings.business", ...write, input: businessSettingsSchema }, async ({ input, user, ip }) => {
  const fieldErrors: FieldErrors = {};
  const value = { ...input };
  for (const field of ["phone", "whatsapp"] as const) {
    if (!value[field]) continue;
    const normalised = normalisePhone(value[field]);
    if (normalised) value[field] = normalised;
    else fieldErrors[field] = ["Enter a valid phone number, for example 0803 123 4567."];
  }
  if (value.email && !z.email().safeParse(value.email).success) fieldErrors.email = ["Enter a valid email address."];
  for (const field of ["mapUrl", "instagram", "facebook", "tiktok", "x"] as const) {
    if (value[field] && !isHttpsUrl(value[field])) fieldErrors[field] = ["Enter a full link starting with https://"];
  }
  if (Object.keys(fieldErrors).length > 0) throw errors.invalid("Please check the highlighted fields.", fieldErrors);
  // Details saved by the owner are real details: the "sample details" notice goes away.
  return save("business", { ...value, email: value.email.toLowerCase(), isPlaceholder: false }, user, ip);
});

export const saveHoursSettingsAction = action({ name: "settings.hours", ...write, input: hoursSettingsSchema }, async ({ input, user, ip }) => {
  const fieldErrors: FieldErrors = {};
  const seen = new Set<number>();
  input.days.forEach((day, index) => {
    seen.add(day.day);
    if (!day.closed && day.close <= day.open) fieldErrors[`days.${index}.close`] = [`${WEEKDAY_NAMES[day.day]} must close after it opens (${formatMinutes(day.open)}).`];
  });
  if (seen.size !== 7) fieldErrors._form = ["Each day of the week must appear once."];
  if (Object.keys(fieldErrors).length > 0) throw errors.invalid("Please check the highlighted fields.", fieldErrors);
  return save("hours", { days: [...input.days].sort((a, b) => a.day - b.day) }, user, ip);
});

export const saveOrderPreparationSettingsAction = action({ name: "settings.orderPreparation", ...write, input: orderPreparationSettingsSchema }, async ({ input, user, ip }) =>
  save("orderPreparation", input, user, ip),
);

export const savePaymentSettingsAction = action({ name: "settings.payments", ...write, input: paymentSettingsSchema }, async ({ input, user, ip }) =>
  save("payments", { ...input, channels: [...new Set(input.channels)] }, user, ip),
);

export const saveTaxSettingsAction = action({ name: "settings.tax", ...write, input: taxSettingsSchema }, async ({ input, user, ip }) => save("tax", input, user, ip));

export const saveNotificationSettingsAction = action({ name: "settings.notifications", ...write, input: notificationSettingsSchema }, async ({ input, user, ip }) =>
  save("notifications", { ...input, staffRecipients: [...new Set(input.staffRecipients.map((address) => address.toLowerCase()))] }, user, ip),
);
