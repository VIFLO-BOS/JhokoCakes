import { z } from "zod";
import type { MediaImage } from "@/modules/catalog/types";
import type { UploadedAsset } from "@/modules/cart/types";
import type { Fulfilment, OrderPaymentStatusValue, OrderStatusValue } from "@/modules/orders/state";

/** Order shapes handed to pages and components. Plain data: safe to pass to client components. */

export type OrderItemView = {
  id: string;
  position: number;
  productRef: string | null;
  productSlug: string | null;
  name: string;
  productType: string;
  categoryName: string | null;
  image: Pick<MediaImage, "provider" | "publicId" | "width" | "height" | "alt"> | null;
  variantLabel: string | null;
  sku: string | null;
  unitBasePrice: number;
  unitOptionsTotal: number;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  discountAllocated: number;
  note: string | null;
  customisations: {
    id: string;
    groupKey: string;
    groupLabel: string;
    kind: string;
    /** What the customer chose or wrote, ready to display. */
    value: string;
    priceDelta: number;
    assets: UploadedAsset[];
  }[];
};

export type OrderEventView = {
  id: string;
  kind: "STATUS_CHANGE" | "NOTE" | "FULFILMENT_UPDATE" | "PAYMENT" | "REFUND";
  fromStatus: OrderStatusValue | null;
  toStatus: OrderStatusValue | null;
  actorType: "SYSTEM" | "CUSTOMER" | "STAFF" | "PROVIDER";
  actorName: string | null;
  note: string | null;
  visibleToCustomer: boolean;
  createdAt: Date;
};

export type DeliveryView = {
  method: Fulfilment;
  status: "PENDING" | "SCHEDULED" | "DISPATCHED" | "COMPLETED" | "FAILED";
  zoneName: string | null;
  fee: number;
  recipientName: string | null;
  recipientPhone: string | null;
  line1: string | null;
  line2: string | null;
  city: string | null;
  state: string | null;
  landmark: string | null;
  instructions: string | null;
  pickupLocationName: string | null;
  pickupAddress: string | null;
  riderName: string | null;
  riderPhone: string | null;
  dispatchedAt: Date | null;
  completedAt: Date | null;
  note: string | null;
};

export type PaymentView = {
  id: string;
  orderId: string;
  provider: "PAYSTACK" | "MANUAL" | "NONE";
  purpose: "FULL" | "DEPOSIT" | "BALANCE";
  reference: string;
  status: "INITIATED" | "PENDING" | "SUCCEEDED" | "FAILED" | "ABANDONED" | "EXPIRED" | "NEEDS_REVIEW" | "NOT_REQUIRED";
  amount: number;
  amountReceived: number;
  amountRefunded: number;
  /** Staff only. */
  fees: number | null;
  channel: string | null;
  cardBrand: string | null;
  cardLast4: string | null;
  bank: string | null;
  paidAt: Date | null;
  failureReason: string | null;
  /** Staff only. */
  reviewReason: string | null;
  /** Staff only. */
  refundDue: number;
  attempt: number;
  note: string | null;
  createdAt: Date;
};

export type RefundView = {
  id: string;
  paymentId: string;
  amount: number;
  reason: string;
  status: "REQUESTED" | "PENDING" | "PROCESSED" | "FAILED";
  initiatedByName: string | null;
  failureReason: string | null;
  restocked: boolean;
  createdAt: Date;
  processedAt: Date | null;
};

export type OrderView = {
  id: string;
  orderNumber: string;
  userId: string | null;
  source: "STOREFRONT" | "QUOTATION" | "ADMIN";
  status: OrderStatusValue;
  statusLabel: string;
  paymentStatus: OrderPaymentStatusValue;
  fulfilmentMethod: Fulfilment;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  currency: string;
  subtotal: number;
  discountTotal: number;
  deliveryFee: number;
  taxTotal: number;
  taxIncluded: number;
  taxLabel: string | null;
  total: number;
  amountPaid: number;
  amountRefunded: number;
  depositRequired: number | null;
  /** What remains to be paid in total. */
  balanceDue: number;
  /** What must be paid next (the deposit while unconfirmed, otherwise the balance). */
  amountDueNow: number;
  couponCode: string | null;
  /** "YYYY-MM-DD" in business time. */
  scheduledDate: string;
  slotStart: number | null;
  slotEnd: number | null;
  /** "Saturday, 24 December 2026, 9:00 AM to 12:00 PM" */
  scheduledLabel: string;
  /** "Delivery to 12 Example Road, Ikeja" / "Pickup at Jhoko Cakes Studio" */
  fulfilmentSummary: string;
  notes: string | null;
  placedAt: Date;
  confirmedAt: Date | null;
  completedAt: Date | null;
  cancelledAt: Date | null;
  cancelReason: string | null;
  expiresAt: Date | null;
  version: number;
  items: OrderItemView[];
  events: OrderEventView[];
  delivery: DeliveryView | null;
  payments: PaymentView[];
  refunds: RefundView[];
  /** Private tracking link path, e.g. /track-order?order=JC-…&t=… */
  trackPath: string;
  /** Private payment link path. */
  payPath: string;
};

export type OrderListRow = {
  id: string;
  orderNumber: string;
  status: OrderStatusValue;
  paymentStatus: OrderPaymentStatusValue;
  fulfilmentMethod: Fulfilment;
  source: "STOREFRONT" | "QUOTATION" | "ADMIN";
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  total: number;
  amountPaid: number;
  amountRefunded: number;
  scheduledDate: string;
  slotLabel: string | null;
  placedAt: Date;
  itemCount: number;
  /** "Red velvet cake × 1, Zobo × 6" */
  itemSummary: string;
  firstImage: OrderItemView["image"];
};

export const ORDER_SORTS = ["newest", "oldest", "scheduled-asc", "scheduled-desc", "total-desc"] as const;
export type OrderSort = (typeof ORDER_SORTS)[number];

export type StaffOrderFilters = {
  query?: string;
  status?: OrderStatusValue | "active" | "all";
  paymentStatus?: OrderPaymentStatusValue;
  method?: Fulfilment;
  /** Scheduled date range, "YYYY-MM-DD". */
  scheduledFrom?: string;
  scheduledTo?: string;
  sort?: OrderSort;
  page?: number;
  pageSize?: number;
};

export const fulfilmentUpdateSchema = z.object({
  orderId: z.uuid(),
  expectedVersion: z.number().int().min(1),
  scheduledDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  slotStart: z.number().int().min(0).max(1439).nullable(),
  slotEnd: z.number().int().min(1).max(1440).nullable(),
  recipientName: z.string().trim().max(80).default(""),
  recipientPhone: z.string().trim().max(20).default(""),
  line1: z.string().trim().max(160).default(""),
  line2: z.string().trim().max(160).default(""),
  city: z.string().trim().max(80).default(""),
  state: z.string().trim().max(80).default(""),
  landmark: z.string().trim().max(160).default(""),
  instructions: z.string().trim().max(400).default(""),
  riderName: z.string().trim().max(80).default(""),
  riderPhone: z.string().trim().max(20).default(""),
  note: z.string().trim().max(400).default(""),
});
export type FulfilmentUpdateInput = z.infer<typeof fulfilmentUpdateSchema>;
