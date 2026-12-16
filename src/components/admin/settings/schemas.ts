import { z } from "zod";
import { compareDateKeys, dateKeyAt, daysBetween, isDateKey } from "@/lib/dates";
import { MAX_AMOUNT_KOBO } from "@/lib/money";
import { PAYMENT_CHANNELS, TAX_MODES } from "@/modules/settings/types";
import { FULFILMENT_METHODS } from "@/modules/scheduling/types";

/**
 * Form schemas for the owner's settings screen. They follow the module schemas in
 * `modules/settings/types.ts` and `modules/scheduling/types.ts` field for field, with messages
 * written for people. The Server Actions validate again with the module schemas.
 */

const text = (max: number, what: string) => z.string().trim().max(max, `Keep ${what} under ${max} characters.`);

// ─────────────────────────────── Settings ───────────────────────────────

export const businessFormSchema = z.object({
  name: z.string().trim().min(1, "Enter the business name.").max(80, "Keep the name under 80 characters."),
  tagline: text(120, "the tagline"),
  email: z.union([z.literal(""), z.email("Enter a valid email address.").max(120, "Keep the email under 120 characters.")]),
  phone: text(20, "the phone number"),
  whatsapp: text(20, "the WhatsApp number"),
  addressLine: text(160, "the street address"),
  city: text(80, "the town or city"),
  state: text(80, "the state"),
  country: text(80, "the country"),
  mapUrl: text(400, "the map link"),
  instagram: text(200, "the link"),
  facebook: text(200, "the link"),
  tiktok: text(200, "the link"),
  x: text(200, "the link"),
});
export type BusinessFormValues = z.input<typeof businessFormSchema>;

const minutes = (message: string) => z.number({ error: message }).int(message);

export const hoursFormSchema = z.object({
  days: z
    .array(
      z.object({
        day: z.number().int().min(0).max(6),
        closed: z.boolean(),
        open: minutes("Choose an opening time.").min(0).max(1439),
        close: minutes("Choose a closing time.").min(1).max(1440),
      }),
    )
    .length(7),
});
export type HoursFormValues = z.input<typeof hoursFormSchema>;

const wholeNumber = (what: string, min: number, max: number) =>
  z
    .number({ error: `Enter ${what} as a whole number.` })
    .int(`Enter ${what} as a whole number.`)
    .min(min, `Enter ${min} or more.`)
    .max(max, `Enter ${max.toLocaleString("en-NG")} or less.`);

export const preparationFormSchema = z.object({
  /** 1440 means "no cut-off". */
  dailyCutoffMinutes: minutes("Choose a cut-off time.").min(0).max(1440),
  sameDayEnabled: z.boolean(),
  sameDayCutoffMinutes: minutes("Choose a same-day cut-off time.").min(0).max(1440),
  maxDaysAhead: wholeNumber("the number of days", 1, 365),
  customOrderMinNoticeDays: wholeNumber("the number of days", 0, 120),
  orderExpiryMinutes: wholeNumber("the number of minutes", 10, 7 * 24 * 60),
});
export type PreparationFormValues = z.input<typeof preparationFormSchema>;

export const taxFormSchema = z.object({
  mode: z.enum(TAX_MODES, { error: "Choose how tax applies." }),
  ratePercent: z
    .number({ error: "Enter the tax rate, for example 7.5." })
    .min(0, "Enter 0 or more.")
    .max(50, "Enter 50 or less.")
    .refine((value) => Math.abs(Math.round(value * 100) - value * 100) < 1e-6, "Use at most two decimal places."),
  label: z.string().trim().min(1, "Enter the name shown on receipts, for example VAT.").max(20, "Keep the name under 20 characters."),
});
export type TaxFormValues = z.input<typeof taxFormSchema>;

export const paymentsFormSchema = z.object({
  channels: z.array(z.enum(PAYMENT_CHANNELS)).min(1, "Choose at least one way to pay."),
  defaultDepositPercent: wholeNumber("the deposit percentage", 0, 100),
  quotationValidityDays: wholeNumber("the number of days", 1, 90),
});
export type PaymentsFormValues = z.input<typeof paymentsFormSchema>;

export const notificationsFormSchema = z.object({
  staffRecipients: z.array(z.email("Each recipient must be a valid email address. Remove or correct the highlighted one.")).max(10, "Add at most 10 recipients."),
  newOrder: z.boolean(),
  newInquiry: z.boolean(),
  paymentNeedsReview: z.boolean(),
  lowStockDigest: z.boolean(),
  reviewRequestDelayDays: wholeNumber("the number of days", 0, 30),
});
export type NotificationsFormValues = z.input<typeof notificationsFormSchema>;

// ─────────────────────────────── Delivery set-up ───────────────────────────────

const amount = (message: string) =>
  z
    .number({ error: message })
    .int("Enter the amount in naira and kobo.")
    .min(0, "Enter ₦0 or more.")
    .max(MAX_AMOUNT_KOBO, "That amount is too large.");

export const zoneFormSchema = z.object({
  name: z.string().trim().min(2, "Give the zone a name of at least 2 characters.").max(80, "Keep the name under 80 characters."),
  areas: z.array(z.string().trim().min(1).max(80, "Keep each area under 80 characters.")).max(60, "List at most 60 areas."),
  fee: amount("Enter the delivery fee. Enter 0 if delivery to this zone is free."),
  minOrder: amount("Enter the smallest order accepted. Enter 0 for no minimum."),
  freeDeliveryAbove: amount("Enter an amount, or leave it empty.").nullable(),
  sameDayAllowed: z.boolean(),
  extraLeadTimeHours: wholeNumber("the hours", 0, 240),
  isActive: z.boolean(),
});
export type ZoneFormValues = z.input<typeof zoneFormSchema>;

export const slotFormSchema = z
  .object({
    method: z.enum(FULFILMENT_METHODS, { error: "Choose delivery or pickup." }),
    dayOfWeek: z.number({ error: "Choose a day." }).int().min(0).max(6),
    start: minutes("Choose a start time.").min(0).max(1439),
    end: minutes("Choose an end time.").min(1).max(1440),
    capacity: wholeNumber("the number of orders", 1, 1000),
    isActive: z.boolean(),
  })
  .refine((slot) => slot.end > slot.start, { path: ["end"], message: "The window must end after it starts." });
export type SlotFormValues = z.input<typeof slotFormSchema>;

/** The longest run of days one closure request may cover. Mirrors the limit in modules/scheduling/staff-actions.ts. */
export const MAX_CLOSURE_RANGE_DAYS = 62;

export const closureFormSchema = z
  .object({
    from: z.string().refine(isDateKey, "Choose the day you are closed."),
    /** Empty for a single day. */
    to: z.union([z.literal(""), z.string().refine(isDateKey, "Choose a valid last day.")]),
    reason: text(120, "the reason"),
    appliesTo: z.enum(["ALL", "DELIVERY", "PICKUP"], { error: "Choose what is closed." }),
  })
  .superRefine((value, ctx) => {
    if (isDateKey(value.from) && compareDateKeys(value.from, dateKeyAt(new Date())) < 0) {
      ctx.addIssue({ code: "custom", path: ["from"], message: "Choose today or a later date." });
    }
    if (value.to && isDateKey(value.from) && isDateKey(value.to)) {
      if (compareDateKeys(value.to, value.from) < 0) ctx.addIssue({ code: "custom", path: ["to"], message: "The last day must be on or after the first day." });
      else if (daysBetween(value.from, value.to) + 1 > MAX_CLOSURE_RANGE_DAYS) ctx.addIssue({ code: "custom", path: ["to"], message: `Close at most ${MAX_CLOSURE_RANGE_DAYS} days at a time.` });
    }
  });
export type ClosureFormValues = z.input<typeof closureFormSchema>;

export const pickupFormSchema = z.object({
  name: z.string().trim().min(2, "Give the location a name of at least 2 characters.").max(80, "Keep the name under 80 characters."),
  address: z.string().trim().min(2, "Enter the address customers collect from.").max(240, "Keep the address under 240 characters."),
  instructions: text(400, "the instructions"),
  isActive: z.boolean(),
});
export type PickupFormValues = z.input<typeof pickupFormSchema>;
