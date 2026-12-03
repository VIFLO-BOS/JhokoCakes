import { z } from "zod";

/** Customer profile data held in MongoDB, keyed by the PostgreSQL account id. */

export const addressSchema = z.object({
  id: z.string(),
  label: z.string().trim().max(40).default("Home"),
  recipientName: z.string().trim().min(2, "Who should receive the order?").max(80),
  /** E.164. */
  recipientPhone: z.string().trim().min(7).max(20),
  line1: z.string().trim().min(3, "Enter the street address").max(160),
  line2: z.string().trim().max(160).default(""),
  city: z.string().trim().min(2, "Enter the city or town").max(80),
  state: z.string().trim().max(80).default(""),
  landmark: z.string().trim().max(160).default(""),
  instructions: z.string().trim().max(400).default(""),
  /** Delivery zone last used with this address. */
  zoneId: z.string().nullable().default(null),
  isDefault: z.boolean().default(false),
});
export type Address = z.infer<typeof addressSchema>;

export const addressInputSchema = addressSchema.omit({ id: true });
export type AddressInput = z.infer<typeof addressInputSchema>;

export const MAX_ADDRESSES = 10;

export const customerProfileSchema = z.object({
  id: z.string(),
  userId: z.string(),
  /** E.164. */
  phone: z.string().nullable().default(null),
  addresses: z.array(addressSchema).max(MAX_ADDRESSES).default([]),
  marketingOptIn: z.boolean().default(false),
  /** Notes written by staff. Never shown to the customer. */
  adminNotes: z
    .array(z.object({ id: z.string(), text: z.string().max(2000), authorId: z.string(), authorName: z.string(), createdAt: z.date() }))
    .max(200)
    .default([]),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type CustomerProfile = z.infer<typeof customerProfileSchema>;

export const profileInputSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  phone: z.string().trim().max(20).default(""),
  marketingOptIn: z.boolean().default(false),
});
export type ProfileInput = z.infer<typeof profileInputSchema>;

export const wishlistSchema = z.object({
  id: z.string(),
  userId: z.string(),
  items: z.array(z.object({ productId: z.string(), addedAt: z.date() })).max(200),
  updatedAt: z.date(),
});
export type Wishlist = z.infer<typeof wishlistSchema>;

export const NOTIFICATION_TYPES = ["order", "payment", "quotation", "inquiry", "review", "account"] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const notificationSchema = z.object({
  id: z.string(),
  userId: z.string(),
  type: z.enum(NOTIFICATION_TYPES),
  title: z.string().max(140),
  body: z.string().max(600),
  href: z.string().max(300).nullable().default(null),
  readAt: z.date().nullable().default(null),
  createdAt: z.date(),
});
export type Notification = z.infer<typeof notificationSchema>;
