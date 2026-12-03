import { z } from "zod";
import { mediaImageSchema, type MediaImage, type ProductType } from "@/modules/catalog/types";

/**
 * A cart stores what the customer chose, never what it costs.
 * Prices are computed on the server from the live catalogue every time the cart is read.
 */

/** A file the customer uploaded as a design reference. */
export const uploadedAssetSchema = mediaImageSchema.pick({ provider: true, publicId: true, width: true, height: true });
export type UploadedAsset = z.infer<typeof uploadedAssetSchema>;

/** One answer to one option group. Which field is used depends on the group's kind. */
export const selectionSchema = z.object({
  groupId: z.string().min(1).max(40),
  choiceIds: z.array(z.string().min(1).max(40)).max(60).optional(),
  text: z.string().max(1000).optional(),
  number: z.number().int().min(0).max(100000).optional(),
  assets: z.array(uploadedAssetSchema).max(5).optional(),
});
export type Selection = z.infer<typeof selectionSchema>;

export const cartItemSchema = z.object({
  id: z.string(),
  productId: z.string(),
  variantId: z.string(),
  selections: z.array(selectionSchema).max(30).default([]),
  quantity: z.number().int().min(1).max(10000),
  note: z.string().max(500).default(""),
  /** Unit price the customer last saw, kept only to tell them when it has changed. Never charged. */
  seenUnitPrice: z.number().int().min(0).optional(),
  addedAt: z.date(),
});
export type CartItem = z.infer<typeof cartItemSchema>;

export const cartSchema = z.object({
  id: z.string(),
  userId: z.string().nullable(),
  /** SHA-256 of the guest cookie token. The token itself is never stored. */
  guestTokenHash: z.string().nullable(),
  items: z.array(cartItemSchema).max(60),
  couponCode: z.string().nullable().default(null),
  createdAt: z.date(),
  updatedAt: z.date(),
  expiresAt: z.date(),
});
export type Cart = z.infer<typeof cartSchema>;

// ── Inputs ──────────────────────────────────────────────────────────────────

export const addToCartSchema = z.object({
  productId: z.string().regex(/^[a-f0-9]{24}$/i),
  variantId: z.string().min(1).max(40),
  selections: z.array(selectionSchema).max(30).default([]),
  quantity: z.number().int().min(1).max(10000).default(1),
  note: z.string().trim().max(500).default(""),
});
export type AddToCartInput = z.infer<typeof addToCartSchema>;

export const updateCartItemSchema = z.object({
  itemId: z.string().min(1).max(40),
  quantity: z.number().int().min(1).max(10000).optional(),
  variantId: z.string().min(1).max(40).optional(),
  selections: z.array(selectionSchema).max(30).optional(),
  note: z.string().trim().max(500).optional(),
});
export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema>;

// ── What the UI receives: a fully priced, validated view ────────────────────

export type LineIssueCode =
  | "product_unavailable"
  | "variant_unavailable"
  | "option_invalid"
  | "quantity_invalid"
  | "out_of_stock"
  | "quote_only";

export type PricedSelection = {
  groupId: string;
  groupKey: string;
  groupLabel: string;
  kind: string;
  /** Human-readable answer: "Red velvet", "Happy 30th, Ada!", "3 images". */
  display: string;
  choiceLabels: string[];
  text?: string;
  number?: number;
  assets?: UploadedAsset[];
  /** Per-unit price effect in kobo. */
  priceDelta: number;
};

export type CartLineView = {
  id: string;
  productId: string;
  slug: string | null;
  name: string;
  productType: ProductType | null;
  categoryName: string | null;
  image: MediaImage | null;
  variantId: string;
  variantLabel: string | null;
  selections: PricedSelection[];
  rawSelections: Selection[];
  quantity: number;
  note: string;
  minQty: number;
  maxQty: number;
  qtyStep: number;
  unitBasePrice: number;
  unitOptionsTotal: number;
  unitPrice: number;
  lineTotal: number;
  leadTimeHours: number;
  sameDayEligible: boolean;
  allowsPickup: boolean;
  allowsDelivery: boolean;
  /** Present when this line cannot be bought as it stands. Such lines are left out of the totals. */
  issue: { code: LineIssueCode; message: string } | null;
  /** Set when the unit price differs from what the customer last saw. */
  priceChangedFrom: number | null;
};

export type CartTotals = {
  subtotal: number;
  discountTotal: number;
  /** Null until a delivery zone or pickup is chosen. */
  deliveryFee: number | null;
  taxTotal: number;
  taxIncluded: number;
  taxLabel: string | null;
  total: number;
};

export type CouponView = {
  code: string;
  description: string;
  /** Null when the code is applied. Otherwise why it does not apply right now. */
  problem: string | null;
  discount: number;
  freeDelivery: boolean;
};

export type CartView = {
  id: string | null;
  lines: CartLineView[];
  /** Units across purchasable lines. */
  itemCount: number;
  totals: CartTotals;
  coupon: CouponView | null;
  /** True when at least one line has an issue the customer must resolve. */
  hasIssues: boolean;
  /** True when every line can be purchased and there is at least one. */
  canCheckout: boolean;
  /** Longest lead time among purchasable lines, in hours. */
  maxLeadTimeHours: number;
};

export const EMPTY_CART: CartView = {
  id: null,
  lines: [],
  itemCount: 0,
  totals: { subtotal: 0, discountTotal: 0, deliveryFee: null, taxTotal: 0, taxIncluded: 0, taxLabel: null, total: 0 },
  coupon: null,
  hasIssues: false,
  canCheckout: false,
  maxLeadTimeHours: 0,
};
