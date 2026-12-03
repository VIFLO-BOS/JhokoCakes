import { z } from "zod";
import type { CartView } from "@/modules/cart/types";
import type { AvailabilityResult, DeliveryQuote, SlotOption } from "@/modules/scheduling/types";

const dateKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date");

export const checkoutAddressSchema = z.object({
  recipientName: z.string().trim().max(80).default(""),
  recipientPhone: z.string().trim().max(20).default(""),
  line1: z.string().trim().min(3, "Enter the street address").max(160),
  line2: z.string().trim().max(160).default(""),
  city: z.string().trim().min(2, "Enter the city or town").max(80),
  state: z.string().trim().max(80).default(""),
  landmark: z.string().trim().max(160).default(""),
  instructions: z.string().trim().max(400).default(""),
});
export type CheckoutAddress = z.infer<typeof checkoutAddressSchema>;

/** What the checkout form submits. No prices: the server computes every amount. */
export const checkoutInputSchema = z
  .object({
    /** Generated when the checkout page loads. Makes a repeated submission return the same order. */
    checkoutKey: z.uuid(),
    name: z.string().trim().min(2, "Enter your name").max(80),
    email: z.email("Enter a valid email address").max(120),
    phone: z.string().trim().min(7, "Enter a phone number we can reach you on").max(20),
    method: z.enum(["DELIVERY", "PICKUP"]),
    zoneId: z.string().max(40).nullable().default(null),
    address: checkoutAddressSchema.nullable().default(null),
    saveAddress: z.boolean().default(false),
    pickupLocationId: z.string().max(40).nullable().default(null),
    date: dateKey,
    slotStart: z.number().int().min(0).max(1439),
    slotEnd: z.number().int().min(1).max(1440),
    notes: z.string().trim().max(1000).default(""),
    acceptTerms: z.boolean().refine((value) => value === true, "Please accept the terms to continue"),
  })
  .superRefine((value, ctx) => {
    if (value.method === "DELIVERY") {
      if (!value.zoneId) ctx.addIssue({ code: "custom", path: ["zoneId"], message: "Choose your delivery area" });
      if (!value.address) ctx.addIssue({ code: "custom", path: ["address", "line1"], message: "Enter the delivery address" });
    } else if (!value.pickupLocationId) {
      ctx.addIssue({ code: "custom", path: ["pickupLocationId"], message: "Choose where to collect your order" });
    }
    if (value.slotEnd <= value.slotStart) ctx.addIssue({ code: "custom", path: ["slotStart"], message: "Choose a time" });
  });
export type CheckoutInput = z.infer<typeof checkoutInputSchema>;

/** Where to send the customer once the order exists. */
export type CheckoutNext =
  | { kind: "redirect"; url: string }
  /** Nothing to pay: straight to the confirmation page. */
  | { kind: "confirmed"; path: string }
  /** The order is saved but the payment page could not be opened: retry from here. */
  | { kind: "pay"; path: string; message: string };

export type PlaceOrderResult = { orderId: string; orderNumber: string; next: CheckoutNext };

export const scheduleQuerySchema = z.object({
  method: z.enum(["DELIVERY", "PICKUP"]),
  zoneId: z.string().max(40).nullable().default(null),
  date: dateKey.nullable().default(null),
});
export type ScheduleQuery = z.infer<typeof scheduleQuerySchema>;

/** Everything the checkout page needs to show for one fulfilment choice. */
export type CheckoutOptions = {
  cart: CartView;
  quote: DeliveryQuote;
  availability: AvailabilityResult;
  /** The date the slots below are for: the requested one, or the earliest available. */
  date: string | null;
  slots: SlotOption[];
};
