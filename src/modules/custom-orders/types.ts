import { z } from "zod";
import { uploadedAssetSchema } from "@/modules/cart/types";
import { MAX_AMOUNT_KOBO } from "@/lib/money";

/**
 * Custom order inquiries live in MongoDB (free-form brief, images, conversation).
 * Quotations and the orders they become live in PostgreSQL.
 */

export const EVENT_TYPES = ["wedding", "birthday", "anniversary", "baby_shower", "corporate", "graduation", "religious", "other"] as const;
export type EventType = (typeof EVENT_TYPES)[number];
export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  wedding: "Wedding",
  birthday: "Birthday",
  anniversary: "Anniversary",
  baby_shower: "Baby shower",
  corporate: "Corporate event",
  graduation: "Graduation",
  religious: "Naming, dedication or religious celebration",
  other: "Something else",
};

export const CAKE_TYPES = ["tiered", "single_tier", "sheet", "cupcakes", "dessert_table", "not_sure"] as const;
export type CakeType = (typeof CAKE_TYPES)[number];
export const CAKE_TYPE_LABELS: Record<CakeType, string> = {
  tiered: "Tiered cake",
  single_tier: "Single-tier cake",
  sheet: "Sheet cake",
  cupcakes: "Cupcakes",
  dessert_table: "Dessert table",
  not_sure: "Not sure yet",
};

export const INQUIRY_STATUSES = ["new", "in_review", "awaiting_customer", "quoted", "accepted", "converted", "declined", "closed"] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];
export const INQUIRY_STATUS_LABELS: Record<InquiryStatus, string> = {
  new: "New",
  in_review: "In review",
  awaiting_customer: "Waiting for customer",
  quoted: "Quotation sent",
  accepted: "Quotation accepted",
  converted: "Converted to order",
  declined: "Declined",
  closed: "Closed",
};

/** Which statuses each status may move to by hand. System-driven moves (quoted, accepted, converted) are set by the quotation flow. */
export const INQUIRY_TRANSITIONS: Record<InquiryStatus, InquiryStatus[]> = {
  new: ["in_review", "awaiting_customer", "declined", "closed"],
  in_review: ["awaiting_customer", "declined", "closed"],
  awaiting_customer: ["in_review", "declined", "closed"],
  quoted: ["in_review", "awaiting_customer", "declined", "closed"],
  accepted: ["closed"],
  converted: [],
  declined: ["in_review"],
  closed: ["in_review"],
};

export const inquiryMessageSchema = z.object({
  id: z.string(),
  from: z.enum(["customer", "staff", "system"]),
  authorName: z.string().max(80),
  body: z.string().max(3000),
  createdAt: z.date(),
});
export type InquiryMessage = z.infer<typeof inquiryMessageSchema>;

export const inquirySchema = z.object({
  id: z.string(),
  /** Public reference, e.g. JCQ-261201-4827. */
  reference: z.string(),
  userId: z.string().nullable(),
  /** SHA-256 of the private link token that lets a guest view and reply. */
  accessTokenHash: z.string(),
  contact: z.object({
    name: z.string(),
    email: z.string(),
    phone: z.string(),
    preferredContact: z.enum(["email", "phone", "whatsapp"]),
  }),
  eventType: z.enum(EVENT_TYPES),
  cakeType: z.enum(CAKE_TYPES),
  servings: z.number().int().nullable(),
  tiers: z.number().int().nullable(),
  flavours: z.array(z.string()),
  designDescription: z.string(),
  colours: z.array(z.string()),
  customText: z.string(),
  images: z.array(uploadedAssetSchema),
  /** Calendar date "YYYY-MM-DD". */
  eventDate: z.string(),
  /** "HH:MM", or empty when the customer did not say. */
  eventTime: z.string(),
  budgetMin: z.number().int().nullable(),
  budgetMax: z.number().int().nullable(),
  fulfilmentMethod: z.enum(["DELIVERY", "PICKUP"]),
  deliveryArea: z.string(),
  specialInstructions: z.string(),
  status: z.enum(INQUIRY_STATUSES),
  assignedToId: z.string().nullable(),
  assignedToName: z.string().nullable(),
  messages: z.array(inquiryMessageSchema),
  /** PostgreSQL ids. */
  quotationId: z.string().nullable(),
  orderId: z.string().nullable(),
  internalNote: z.string(),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type Inquiry = z.infer<typeof inquirySchema>;

const budget = z.number().int().min(0).max(MAX_AMOUNT_KOBO).nullable().default(null);

/** What the Custom Order Studio form submits. */
export const inquiryInputSchema = z
  .object({
    name: z.string().trim().min(2, "Enter your name").max(80),
    email: z.email("Enter a valid email address").max(120),
    phone: z.string().trim().min(7, "Enter a phone number we can reach you on").max(20),
    preferredContact: z.enum(["email", "phone", "whatsapp"]).default("whatsapp"),
    eventType: z.enum(EVENT_TYPES),
    cakeType: z.enum(CAKE_TYPES),
    servings: z.number().int().min(1).max(5000).nullable().default(null),
    tiers: z.number().int().min(1).max(12).nullable().default(null),
    flavours: z.array(z.string().trim().min(1).max(60)).max(8).default([]),
    designDescription: z.string().trim().min(20, "Describe the cake you have in mind (a sentence or two is enough)").max(3000),
    colours: z.array(z.string().trim().min(1).max(40)).max(8).default([]),
    customText: z.string().trim().max(200).default(""),
    images: z.array(uploadedAssetSchema).max(5).default([]),
    eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the date of your event"),
    eventTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
      .or(z.literal(""))
      .default(""),
    budgetMin: budget,
    budgetMax: budget,
    fulfilmentMethod: z.enum(["DELIVERY", "PICKUP"]).default("PICKUP"),
    deliveryArea: z.string().trim().max(160).default(""),
    specialInstructions: z.string().trim().max(2000).default(""),
    /** Honeypot. */
    company: z.string().max(0).optional().default(""),
  })
  .superRefine((value, ctx) => {
    if (value.budgetMin !== null && value.budgetMax !== null && value.budgetMin > value.budgetMax) {
      ctx.addIssue({ code: "custom", path: ["budgetMax"], message: "The upper budget must be at least the lower one" });
    }
    if (value.fulfilmentMethod === "DELIVERY" && value.deliveryArea.length < 2) {
      ctx.addIssue({ code: "custom", path: ["deliveryArea"], message: "Tell us the area to deliver to" });
    }
  });
export type InquiryInput = z.infer<typeof inquiryInputSchema>;

// ── Quotations (PostgreSQL) — input shapes ──────────────────────────────────

export const quotationItemInputSchema = z.object({
  description: z.string().trim().min(2, "Describe this line").max(300),
  quantity: z.number().int().min(1).max(10000),
  unitPrice: z.number().int().min(0).max(MAX_AMOUNT_KOBO),
});

export const quotationInputSchema = z
  .object({
    items: z.array(quotationItemInputSchema).min(1, "Add at least one line").max(30),
    discount: z.number().int().min(0).max(MAX_AMOUNT_KOBO).default(0),
    deliveryFee: z.number().int().min(0).max(MAX_AMOUNT_KOBO).default(0),
    depositAmount: z.number().int().min(0).max(MAX_AMOUNT_KOBO),
    fulfilmentMethod: z.enum(["DELIVERY", "PICKUP"]),
    fulfilmentNote: z.string().trim().max(600).default(""),
    eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    eventTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
      .or(z.literal(""))
      .default(""),
    /** Calendar date the offer stays open until. */
    validUntil: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    customerNote: z.string().trim().max(2000).default(""),
    internalNote: z.string().trim().max(2000).default(""),
  })
  .superRefine((value, ctx) => {
    const subtotal = value.items.reduce((total, item) => total + item.quantity * item.unitPrice, 0);
    if (value.discount > subtotal) ctx.addIssue({ code: "custom", path: ["discount"], message: "The discount cannot exceed the subtotal" });
    const beforeTax = subtotal - value.discount + value.deliveryFee;
    if (beforeTax > MAX_AMOUNT_KOBO) ctx.addIssue({ code: "custom", path: ["items"], message: "The total is too large" });
    // The deposit is compared with the total in `saveQuotation`, which knows the tax setting: with
    // tax added on top, a deposit of the full total is more than this pre-tax figure.
  });
export type QuotationInput = z.infer<typeof quotationInputSchema>;

/** A quotation as shown to staff and customers. */
export type QuotationView = {
  id: string;
  quoteNumber: string;
  inquiryId: string;
  status: "DRAFT" | "SENT" | "ACCEPTED" | "DECLINED" | "EXPIRED" | "WITHDRAWN" | "CONVERTED";
  version: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  items: { id: string; description: string; quantity: number; unitPrice: number; lineTotal: number }[];
  subtotal: number;
  discount: number;
  deliveryFee: number;
  tax: number;
  total: number;
  depositAmount: number;
  fulfilmentMethod: "DELIVERY" | "PICKUP";
  fulfilmentNote: string;
  eventDate: string;
  eventTime: string;
  validUntil: Date;
  customerNote: string;
  internalNote: string;
  orderId: string | null;
  sentAt: Date | null;
  respondedAt: Date | null;
  declineReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  /** True when it can still be accepted: sent, latest version, not past its validity date. */
  isOpen: boolean;
};
