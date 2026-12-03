import type { ObjectId } from "mongodb";
import type { Category, OptionTemplate, Product } from "@/modules/catalog/types";
import type { Cart } from "@/modules/cart/types";
import type { CustomerProfile, Notification, Wishlist } from "@/modules/customers/types";
import type { Closure, DeliveryZone, PickupLocation, TimeSlot } from "@/modules/scheduling/types";
import type { SettingsDoc } from "@/modules/settings/types";
import type { ContactMessage, ContentDoc, Faq, GalleryItem, NewsletterSubscriber, Testimonial } from "@/modules/content/types";
import type { Inquiry } from "@/modules/custom-orders/types";
import type { Review } from "@/modules/reviews/types";
import type { InventoryItem, InventoryMovement } from "@/modules/inventory/types";

/**
 * The MongoDB collections and the shape of a stored document in each.
 * A stored document is the shared type with `_id` in place of `id`.
 */

export type Doc<T> = Omit<T, "id"> & { _id: ObjectId };

/** Stock set aside for a checkout until payment succeeds or the hold expires (ARCHITECTURE §8.5). */
export type StockHold = {
  id: string;
  /** The order's idempotency key: one hold per checkout attempt. */
  checkoutKey: string;
  /** PostgreSQL order id, set once the order exists. */
  orderId: string | null;
  lines: { productId: string; variantId: string; quantity: number; applied: boolean }[];
  status: "pending" | "held" | "committed" | "released";
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
};

/** An image uploaded but not yet attached to a saved record. Cleaned up after a day if never claimed. */
export type PendingUpload = { id: string; provider: "cloudinary" | "local"; publicId: string; purpose: string; createdAt: Date };

export type CollectionMap = {
  categories: Doc<Category>;
  products: Doc<Product>;
  optionTemplates: Doc<OptionTemplate>;
  customerProfiles: Doc<CustomerProfile>;
  wishlists: Doc<Wishlist>;
  carts: Doc<Cart>;
  stockHolds: Doc<StockHold>;
  reviews: Doc<Review>;
  inquiries: Doc<Inquiry>;
  gallery: Doc<GalleryItem>;
  testimonials: Doc<Testimonial>;
  faqs: Doc<Faq>;
  content: ContentDoc & { _id: ObjectId };
  settings: SettingsDoc & { _id: ObjectId };
  deliveryZones: Doc<DeliveryZone>;
  timeSlots: Doc<TimeSlot>;
  closures: Doc<Closure>;
  pickupLocations: Doc<PickupLocation>;
  inventoryItems: Doc<InventoryItem>;
  inventoryMovements: Doc<InventoryMovement>;
  notifications: Doc<Notification>;
  newsletterSubscribers: Doc<NewsletterSubscriber>;
  contactMessages: Doc<ContactMessage>;
  pendingUploads: Doc<PendingUpload>;
};

export type CollectionName = keyof CollectionMap;

export const COLLECTION_NAMES: CollectionName[] = [
  "categories",
  "products",
  "optionTemplates",
  "customerProfiles",
  "wishlists",
  "carts",
  "stockHolds",
  "reviews",
  "inquiries",
  "gallery",
  "testimonials",
  "faqs",
  "content",
  "settings",
  "deliveryZones",
  "timeSlots",
  "closures",
  "pickupLocations",
  "inventoryItems",
  "inventoryMovements",
  "notifications",
  "newsletterSubscribers",
  "contactMessages",
  "pendingUploads",
];

/** Converts a stored document to the shape the rest of the app uses. */
export function fromDoc<T extends { _id: ObjectId }>(doc: T): Omit<T, "_id"> & { id: string } {
  const { _id, ...rest } = doc;
  return { ...rest, id: _id.toHexString() };
}

export function fromDocs<T extends { _id: ObjectId }>(docs: T[]): (Omit<T, "_id"> & { id: string })[] {
  return docs.map(fromDoc);
}
