import { z } from "zod";

/**
 * Business settings. Each key is one document in the `settings` collection.
 * `DEFAULT_SETTINGS` is what the system uses until staff save their own values,
 * so nothing ever depends on a settings document existing.
 */

export const businessSettingsSchema = z.object({
  name: z.string().trim().min(1).max(80).default("Jhoko Cakes"),
  tagline: z.string().trim().max(120).default("Cakes, small chops and drinks, made fresh to order"),
  email: z.string().trim().max(120).default(""),
  /** E.164, e.g. +2348031234567. */
  phone: z.string().trim().max(20).default(""),
  whatsapp: z.string().trim().max(20).default(""),
  addressLine: z.string().trim().max(160).default(""),
  city: z.string().trim().max(80).default(""),
  state: z.string().trim().max(80).default(""),
  country: z.string().trim().max(80).default("Nigeria"),
  mapUrl: z.string().trim().max(400).default(""),
  instagram: z.string().trim().max(200).default(""),
  facebook: z.string().trim().max(200).default(""),
  tiktok: z.string().trim().max(200).default(""),
  x: z.string().trim().max(200).default(""),
  /** True until staff replace the sample details; the site shows a notice to staff while it is set. */
  isPlaceholder: z.boolean().default(true),
});
export type BusinessSettings = z.infer<typeof businessSettingsSchema>;

export const dayHoursSchema = z.object({
  /** 0 = Sunday … 6 = Saturday. */
  day: z.number().int().min(0).max(6),
  closed: z.boolean().default(false),
  /** Minutes from midnight. */
  open: z.number().int().min(0).max(1439).default(540),
  close: z.number().int().min(1).max(1440).default(1080),
});
export const hoursSettingsSchema = z.object({
  days: z.array(dayHoursSchema).length(7),
});
export type HoursSettings = z.infer<typeof hoursSettingsSchema>;

export const orderPreparationSettingsSchema = z.object({
  /** Orders placed after this time of day count as placed the next day. Minutes from midnight. */
  dailyCutoffMinutes: z.number().int().min(0).max(1440).default(17 * 60),
  sameDayEnabled: z.boolean().default(true),
  /** Latest time of day a same-day order is accepted. Minutes from midnight. */
  sameDayCutoffMinutes: z.number().int().min(0).max(1440).default(11 * 60),
  /** How far ahead customers may schedule. */
  maxDaysAhead: z.number().int().min(1).max(365).default(60),
  /** Minimum notice for custom cake requests. */
  customOrderMinNoticeDays: z.number().int().min(0).max(120).default(5),
  /** How long an unpaid order holds its stock and slot. */
  orderExpiryMinutes: z.number().int().min(10).max(7 * 24 * 60).default(60),
});
export type OrderPreparationSettings = z.infer<typeof orderPreparationSettingsSchema>;

export const TAX_MODES = ["off", "inclusive", "exclusive"] as const;
export type TaxMode = (typeof TAX_MODES)[number];

export const taxSettingsSchema = z.object({
  /** off: prices are final. inclusive: prices already contain tax (shown for information). exclusive: tax is added at checkout. */
  mode: z.enum(TAX_MODES).default("off"),
  ratePercent: z.number().min(0).max(50).default(7.5),
  label: z.string().trim().min(1).max(20).default("VAT"),
});
export type TaxSettings = z.infer<typeof taxSettingsSchema>;

export const PAYMENT_CHANNELS = ["card", "bank_transfer", "bank", "ussd", "qr", "mobile_money"] as const;
export type PaymentChannel = (typeof PAYMENT_CHANNELS)[number];

export const PAYMENT_CHANNEL_LABELS: Record<PaymentChannel, string> = {
  card: "Card",
  bank_transfer: "Bank transfer",
  bank: "Pay with bank account",
  ussd: "USSD",
  qr: "QR code",
  mobile_money: "Mobile money",
};

export const paymentSettingsSchema = z.object({
  channels: z.array(z.enum(PAYMENT_CHANNELS)).min(1).default(["card", "bank_transfer", "ussd"]),
  /** Default deposit on custom-order quotations, as a whole percentage. */
  defaultDepositPercent: z.number().int().min(0).max(100).default(50),
  /** Days a quotation stays open by default. */
  quotationValidityDays: z.number().int().min(1).max(90).default(7),
});
export type PaymentSettings = z.infer<typeof paymentSettingsSchema>;

export const notificationSettingsSchema = z.object({
  /** Addresses that receive staff alerts. */
  staffRecipients: z.array(z.email()).max(10).default([]),
  newOrder: z.boolean().default(true),
  newInquiry: z.boolean().default(true),
  paymentNeedsReview: z.boolean().default(true),
  lowStockDigest: z.boolean().default(true),
  /** Days after completion before asking the customer for a review. */
  reviewRequestDelayDays: z.number().int().min(0).max(30).default(3),
});
export type NotificationSettings = z.infer<typeof notificationSettingsSchema>;

export const settingsSchemas = {
  business: businessSettingsSchema,
  hours: hoursSettingsSchema,
  orderPreparation: orderPreparationSettingsSchema,
  tax: taxSettingsSchema,
  payments: paymentSettingsSchema,
  notifications: notificationSettingsSchema,
} as const;

export type SettingsKey = keyof typeof settingsSchemas;
export type SettingsMap = {
  business: BusinessSettings;
  hours: HoursSettings;
  orderPreparation: OrderPreparationSettings;
  tax: TaxSettings;
  payments: PaymentSettings;
  notifications: NotificationSettings;
};

export const SETTINGS_KEYS = Object.keys(settingsSchemas) as SettingsKey[];

export const DEFAULT_SETTINGS: SettingsMap = {
  business: businessSettingsSchema.parse({}),
  hours: {
    days: [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, closed: day === 0, open: 9 * 60, close: 18 * 60 })),
  },
  orderPreparation: orderPreparationSettingsSchema.parse({}),
  tax: taxSettingsSchema.parse({}),
  payments: paymentSettingsSchema.parse({}),
  notifications: notificationSettingsSchema.parse({}),
};

/** Stored document shape. */
export type SettingsDoc = {
  key: SettingsKey;
  value: unknown;
  updatedAt: Date;
  updatedBy: string | null;
};
