import { z } from "zod";
import { MAX_AMOUNT_KOBO } from "@/lib/money";

/** Delivery zones, time slots, closures and pickup locations: all staff-managed configuration. */

const amount = z.number().int().min(0).max(MAX_AMOUNT_KOBO);

export const FULFILMENT_METHODS = ["DELIVERY", "PICKUP"] as const;
export type FulfilmentMethodValue = (typeof FULFILMENT_METHODS)[number];

export const deliveryZoneSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(2).max(80),
  /** Neighbourhoods or landmarks covered, to help customers pick the right zone. */
  areas: z.array(z.string().trim().min(1).max(80)).max(60).default([]),
  fee: amount,
  /** Smallest order subtotal accepted for this zone. */
  minOrder: amount.default(0),
  /** Delivery is free at or above this subtotal. Null means never free. */
  freeDeliveryAbove: amount.nullable().default(null),
  sameDayAllowed: z.boolean().default(true),
  /** Extra notice this zone needs on top of product lead times. */
  extraLeadTimeHours: z.number().int().min(0).max(240).default(0),
  isActive: z.boolean().default(true),
  position: z.number().int().min(0).default(0),
  isSample: z.boolean().default(false),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type DeliveryZone = z.infer<typeof deliveryZoneSchema>;

export const deliveryZoneInputSchema = deliveryZoneSchema.omit({ id: true, createdAt: true, updatedAt: true, position: true, isSample: true });
export type DeliveryZoneInput = z.infer<typeof deliveryZoneInputSchema>;

export const timeSlotSchema = z.object({
  id: z.string(),
  method: z.enum(FULFILMENT_METHODS),
  /** 0 = Sunday … 6 = Saturday. */
  dayOfWeek: z.number().int().min(0).max(6),
  /** Minutes from midnight, business time. */
  start: z.number().int().min(0).max(1439),
  end: z.number().int().min(1).max(1440),
  /** Most orders accepted in this window on any one date. */
  capacity: z.number().int().min(1).max(1000).default(8),
  isActive: z.boolean().default(true),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type TimeSlot = z.infer<typeof timeSlotSchema>;

export const timeSlotInputSchema = timeSlotSchema
  .omit({ id: true, createdAt: true, updatedAt: true })
  .refine((slot) => slot.end > slot.start, { path: ["end"], message: "The window must end after it starts" });
export type TimeSlotInput = z.infer<typeof timeSlotInputSchema>;

export const closureSchema = z.object({
  id: z.string(),
  /** Calendar date "YYYY-MM-DD" in business time. */
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().trim().max(120).default(""),
  /** Which fulfilment methods are closed on this date. */
  appliesTo: z.enum(["ALL", "DELIVERY", "PICKUP"]).default("ALL"),
  createdAt: z.date(),
});
export type Closure = z.infer<typeof closureSchema>;

export const closureInputSchema = closureSchema.omit({ id: true, createdAt: true });
export type ClosureInput = z.infer<typeof closureInputSchema>;

export const pickupLocationSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(2).max(80),
  address: z.string().trim().min(2).max(240),
  instructions: z.string().trim().max(400).default(""),
  isActive: z.boolean().default(true),
  isSample: z.boolean().default(false),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type PickupLocation = z.infer<typeof pickupLocationSchema>;

export const pickupLocationInputSchema = pickupLocationSchema.omit({ id: true, createdAt: true, updatedAt: true, isSample: true });
export type PickupLocationInput = z.infer<typeof pickupLocationInputSchema>;

// ── Results of availability calculations ────────────────────────────────────

export type SlotOption = {
  id: string;
  start: number;
  end: number;
  label: string;
  /** Places left on the requested date. */
  remaining: number;
  available: boolean;
  /** Why the slot cannot be chosen, when it cannot. */
  reason: string | null;
};

export type DateOption = {
  date: string;
  label: string;
  available: boolean;
  reason: string | null;
};

export type FulfilmentProblem = {
  code: "method_not_allowed" | "zone_excluded" | "below_minimum" | "zone_inactive" | "no_zone" | "no_pickup_location";
  message: string;
  /** Cart line ids this problem concerns, when it is about particular items. */
  lineIds?: string[];
};

export type DeliveryQuote = {
  method: FulfilmentMethodValue;
  zoneId: string | null;
  zoneName: string | null;
  fee: number;
  /** True when the fee was waived by the zone's free-delivery threshold. */
  freeByThreshold: boolean;
  problems: FulfilmentProblem[];
};

export type AvailabilityResult = {
  /** First date the cart could be fulfilled by this method. Null when no date within range works. */
  earliestDate: string | null;
  sameDayPossible: boolean;
  /** Selectable dates from the earliest onwards, including closed days marked unavailable. */
  dates: DateOption[];
  leadTimeHours: number;
};
