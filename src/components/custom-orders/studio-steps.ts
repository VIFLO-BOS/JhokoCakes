import { z } from "zod";
import { formatDateKey } from "@/lib/dates";
import { MAX_AMOUNT_KOBO } from "@/lib/money";
import { CAKE_TYPES, EVENT_TYPES, type CakeType, type EventType } from "@/modules/custom-orders/types";
import type { UploaderImage } from "@/components/media/image-uploader";

/**
 * The Custom Order Studio's steps and the checks each one runs in the browser before moving on.
 * The limits mirror `inquiryInputSchema`, which the server applies again to the whole request.
 */

export type StudioValues = {
  eventType: EventType | "";
  eventDate: string;
  eventTime: string;
  cakeType: CakeType | "";
  tiers: number | null;
  servings: number | null;
  flavours: string[];
  designDescription: string;
  colours: string[];
  customText: string;
  images: UploaderImage[];
  budgetMin: number | null;
  budgetMax: number | null;
  fulfilmentMethod: "PICKUP" | "DELIVERY";
  deliveryArea: string;
  specialInstructions: string;
  name: string;
  email: string;
  phone: string;
  preferredContact: "whatsapp" | "phone" | "email";
  /** Honeypot: people never see it, so it stays empty. */
  company: string;
};

export type StudioField = keyof StudioValues;

export const STUDIO_STEPS = [
  { key: "occasion", title: "The occasion", description: "What you are celebrating, and when.", fields: ["eventType", "eventDate", "eventTime"] },
  { key: "cake", title: "The cake", description: "The kind of cake, its size and flavours.", fields: ["cakeType", "tiers", "servings", "flavours"] },
  { key: "design", title: "The design", description: "How it should look. Photos help us understand.", fields: ["designDescription", "colours", "customText", "images"] },
  { key: "delivery", title: "Budget and delivery", description: "What you would like to spend, and how the cake reaches you.", fields: ["budgetMin", "budgetMax", "fulfilmentMethod", "deliveryArea", "specialInstructions"] },
  { key: "contact", title: "Your details", description: "How we reach you about this request.", fields: ["name", "email", "phone", "preferredContact", "company"] },
  { key: "review", title: "Review and send", description: "Check everything, then send it to our cake artists.", fields: [] },
] as const satisfies readonly { key: string; title: string; description: string; fields: readonly StudioField[] }[];

export const LAST_STEP = STUDIO_STEPS.length - 1;

/** The step that holds a field, from an error path such as "images.0.publicId". Unknown paths go to the review step. */
export function stepOfPath(path: string): number {
  const root = path.split(".")[0] as StudioField;
  const index = STUDIO_STEPS.findIndex((step) => (step.fields as readonly StudioField[]).includes(root));
  return index === -1 ? LAST_STEP : index;
}

/** Tiers only mean something for these. */
export function asksForTiers(cakeType: StudioValues["cakeType"]): boolean {
  return cakeType === "tiered" || cakeType === "not_sure";
}

const count = (label: string, max: number) =>
  z
    .number(`Enter a number for ${label}, or leave it blank`)
    .int(`Use a whole number for ${label}`)
    .min(1, `${label.charAt(0).toUpperCase()}${label.slice(1)} must be at least 1`)
    .max(max, `For more than ${max.toLocaleString("en-NG")} ${label}, tell us in the design description`)
    .nullable();

const budget = z.number().int().min(0).max(MAX_AMOUNT_KOBO, "That amount is too large").nullable();

/** One schema per step, in order. The review step checks nothing of its own. */
export function buildStepSchemas(limits: { earliestDate: string; latestDate: string; minNoticeDays: number }) {
  const notice =
    limits.minNoticeDays > 0
      ? `Custom cakes need at least ${limits.minNoticeDays} day${limits.minNoticeDays === 1 ? "" : "s"} of notice. The earliest date we can take is ${formatDateKey(limits.earliestDate)}.`
      : "That date has already passed. Choose the date of your event.";

  return [
    z.object({
      eventType: z.enum(EVENT_TYPES, "Choose what you are celebrating"),
      eventDate: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the date of your event")
        .refine((value) => value >= limits.earliestDate, notice)
        .refine((value) => value <= limits.latestDate, "That date is more than three years away. Please check the year."),
      eventTime: z.union([z.literal(""), z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a time such as 2:30 PM, or leave it blank")]),
    }),
    z.object({
      cakeType: z.enum(CAKE_TYPES, "Choose the kind of cake"),
      tiers: count("tiers", 12),
      servings: count("guests", 5000),
      flavours: z.array(z.string().trim().min(1).max(60, "Keep each flavour under 60 characters")).max(8, "Choose up to 8 flavours"),
    }),
    z.object({
      designDescription: z.string().trim().min(20, "Describe the cake you have in mind (a sentence or two is enough)").max(3000, "Keep the description under 3,000 characters"),
      colours: z.array(z.string().trim().min(1).max(40, "Keep each colour under 40 characters")).max(8, "Add up to 8 colours"),
      customText: z.string().trim().max(200, "Keep the wording under 200 characters"),
      images: z.array(z.object({ publicId: z.string() })).max(5, "Add up to five photos"),
    }),
    z
      .object({
        budgetMin: budget,
        budgetMax: budget,
        fulfilmentMethod: z.enum(["PICKUP", "DELIVERY"], "Choose delivery or pickup"),
        deliveryArea: z.string().trim().max(160, "Keep the area under 160 characters"),
        specialInstructions: z.string().trim().max(2000, "Keep this under 2,000 characters"),
      })
      .superRefine((value, ctx) => {
        if (value.budgetMin !== null && value.budgetMax !== null && value.budgetMin > value.budgetMax) {
          ctx.addIssue({ code: "custom", path: ["budgetMax"], message: "The upper budget must be at least the lower one" });
        }
        if (value.fulfilmentMethod === "DELIVERY" && value.deliveryArea.trim().length < 2) {
          ctx.addIssue({ code: "custom", path: ["deliveryArea"], message: "Tell us the area to deliver to" });
        }
      }),
    z.object({
      name: z.string().trim().min(2, "Enter your name").max(80, "Keep your name under 80 characters"),
      email: z.string().trim().pipe(z.email("Enter a valid email address").max(120, "That email address is too long")),
      phone: z.string().trim().min(7, "Enter a phone number we can reach you on").max(20, "That phone number is too long"),
      preferredContact: z.enum(["whatsapp", "phone", "email"], "Choose how we should contact you"),
      company: z.string(),
    }),
    z.object({}),
  ] as const;
}

/** What the server is sent: the request exactly as the form holds it, tidied. Prices are never part of it. */
export function toInquiryPayload(values: StudioValues) {
  return {
    name: values.name.trim(),
    email: values.email.trim(),
    phone: values.phone.trim(),
    preferredContact: values.preferredContact,
    eventType: values.eventType,
    cakeType: values.cakeType,
    servings: values.servings ?? null,
    tiers: asksForTiers(values.cakeType) ? (values.tiers ?? null) : null,
    flavours: values.flavours,
    designDescription: values.designDescription.trim(),
    colours: values.colours,
    customText: values.customText.trim(),
    images: values.images.map(({ provider, publicId, width, height }) => ({ provider, publicId, width, height })),
    eventDate: values.eventDate,
    eventTime: values.eventTime,
    budgetMin: values.budgetMin,
    budgetMax: values.budgetMax,
    fulfilmentMethod: values.fulfilmentMethod,
    deliveryArea: values.fulfilmentMethod === "DELIVERY" ? values.deliveryArea.trim() : "",
    specialInstructions: values.specialInstructions.trim(),
    company: values.company,
  };
}
