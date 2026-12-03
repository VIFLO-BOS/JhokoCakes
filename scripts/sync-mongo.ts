import type { CreateIndexesOptions, Db, IndexSpecification } from "mongodb";
import { closeMongo, mongoDb } from "@/server/db/mongo";
import type { CollectionName } from "@/server/db/collections";

/**
 * Creates every MongoDB collection with its validator and indexes (ARCHITECTURE §7.2).
 * Safe to run at any time: existing collections are updated in place, existing indexes are kept.
 *
 *   pnpm mongo:sync
 */

type Bson = "string" | "int" | "long" | "double" | "number" | "bool" | "date" | "object" | "array" | "objectId" | "null";
type Field = Bson | Bson[] | { bsonType: Bson | Bson[]; enum?: unknown[]; minimum?: number; maximum?: number };

function schema(required: string[], properties: Record<string, Field>) {
  const mapped: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(properties)) {
    mapped[key] = typeof value === "string" || Array.isArray(value) ? { bsonType: value } : value;
  }
  return { $jsonSchema: { bsonType: "object", required: ["_id", ...required], properties: { _id: { bsonType: "objectId" }, ...mapped } } };
}

type Definition = {
  validator: ReturnType<typeof schema>;
  indexes: { keys: IndexSpecification; options?: CreateIndexesOptions }[];
};

const money = { bsonType: ["int", "long", "double"] as Bson[], minimum: 0 };
const stamp: Record<string, Field> = { createdAt: "date", updatedAt: "date" };

const definitions: Record<CollectionName, Definition> = {
  categories: {
    validator: schema(["slug", "name", "position", "isActive"], { slug: "string", name: "string", position: ["int", "long", "double"], isActive: "bool", ...stamp }),
    indexes: [{ keys: { slug: 1 }, options: { unique: true } }, { keys: { position: 1 } }],
  },
  products: {
    validator: schema(["slug", "name", "type", "categoryId", "status", "variants", "minPrice", "availability", "version"], {
      slug: "string",
      name: "string",
      type: { bsonType: "string", enum: ["cake", "small_chops", "drink", "other"] },
      categoryId: "string",
      status: { bsonType: "string", enum: ["draft", "published", "archived"] },
      images: "array",
      variants: "array",
      optionGroups: "array",
      minPrice: money,
      maxPrice: money,
      availability: "object",
      version: ["int", "long", "double"],
      ...stamp,
    }),
    indexes: [
      { keys: { slug: 1 }, options: { unique: true } },
      { keys: { previousSlugs: 1 } },
      { keys: { status: 1, categorySlug: 1, position: 1 } },
      { keys: { status: 1, categoryId: 1 } },
      { keys: { status: 1, type: 1 } },
      { keys: { status: 1, minPrice: 1 } },
      { keys: { status: 1, publishedAt: -1 } },
      { keys: { status: 1, salesCount: -1 } },
      { keys: { status: 1, "badges.bestseller": 1 } },
      { keys: { name: "text", tagline: "text", tags: "text" }, options: { name: "product_text", weights: { name: 10, tags: 5, tagline: 2 } } },
    ],
  },
  optionTemplates: {
    validator: schema(["name", "group"], { name: "string", group: "object", ...stamp }),
    indexes: [{ keys: { name: 1 } }],
  },
  customerProfiles: {
    validator: schema(["userId", "addresses"], { userId: "string", phone: ["string", "null"], addresses: "array", marketingOptIn: "bool", ...stamp }),
    indexes: [{ keys: { userId: 1 }, options: { unique: true } }],
  },
  wishlists: {
    validator: schema(["userId", "items"], { userId: "string", items: "array", updatedAt: "date" }),
    indexes: [{ keys: { userId: 1 }, options: { unique: true } }],
  },
  carts: {
    validator: schema(["items", "expiresAt"], { userId: ["string", "null"], guestTokenHash: ["string", "null"], items: "array", couponCode: ["string", "null"], expiresAt: "date", ...stamp }),
    indexes: [
      { keys: { userId: 1 }, options: { unique: true, partialFilterExpression: { userId: { $type: "string" } } } },
      { keys: { guestTokenHash: 1 }, options: { unique: true, partialFilterExpression: { guestTokenHash: { $type: "string" } } } },
      // Carts delete themselves when they expire.
      { keys: { expiresAt: 1 }, options: { expireAfterSeconds: 0 } },
    ],
  },
  stockHolds: {
    validator: schema(["checkoutKey", "lines", "status", "expiresAt"], {
      checkoutKey: "string",
      orderId: ["string", "null"],
      lines: "array",
      status: { bsonType: "string", enum: ["pending", "held", "committed", "released"] },
      expiresAt: "date",
      ...stamp,
    }),
    indexes: [{ keys: { checkoutKey: 1 }, options: { unique: true } }, { keys: { status: 1, expiresAt: 1 } }],
  },
  reviews: {
    validator: schema(["productId", "userId", "orderId", "rating", "status"], {
      productId: "string",
      userId: "string",
      orderId: "string",
      rating: { bsonType: ["int", "long", "double"], minimum: 1, maximum: 5 },
      status: { bsonType: "string", enum: ["pending", "approved", "rejected"] },
      ...stamp,
    }),
    indexes: [{ keys: { userId: 1, productId: 1 }, options: { unique: true } }, { keys: { productId: 1, status: 1, createdAt: -1 } }, { keys: { status: 1, createdAt: -1 } }],
  },
  inquiries: {
    validator: schema(["reference", "contact", "eventType", "eventDate", "status", "messages"], {
      reference: "string",
      userId: ["string", "null"],
      contact: "object",
      eventType: "string",
      eventDate: "string",
      status: { bsonType: "string", enum: ["new", "in_review", "awaiting_customer", "quoted", "accepted", "converted", "declined", "closed"] },
      images: "array",
      messages: "array",
      ...stamp,
    }),
    indexes: [{ keys: { reference: 1 }, options: { unique: true } }, { keys: { status: 1, createdAt: -1 } }, { keys: { userId: 1, createdAt: -1 } }, { keys: { eventDate: 1 } }],
  },
  gallery: {
    validator: schema(["image", "position", "isPublished"], { image: "object", position: ["int", "long", "double"], isPublished: "bool", ...stamp }),
    indexes: [{ keys: { isPublished: 1, position: 1 } }],
  },
  testimonials: {
    validator: schema(["quote", "authorName", "position", "isPublished"], { quote: "string", authorName: "string", position: ["int", "long", "double"], isPublished: "bool", ...stamp }),
    indexes: [{ keys: { isPublished: 1, position: 1 } }],
  },
  faqs: {
    validator: schema(["question", "answer", "group", "position", "isPublished"], { question: "string", answer: "string", group: "string", position: ["int", "long", "double"], isPublished: "bool", ...stamp }),
    indexes: [{ keys: { isPublished: 1, group: 1, position: 1 } }],
  },
  content: {
    validator: schema(["key", "published", "version"], { key: "string", published: "object", draft: ["object", "null"], version: ["int", "long", "double"], updatedAt: "date" }),
    indexes: [{ keys: { key: 1 }, options: { unique: true } }],
  },
  settings: {
    validator: schema(["key", "value"], { key: "string", value: "object", updatedAt: "date" }),
    indexes: [{ keys: { key: 1 }, options: { unique: true } }],
  },
  deliveryZones: {
    validator: schema(["name", "fee", "isActive", "position"], { name: "string", fee: money, minOrder: money, isActive: "bool", position: ["int", "long", "double"], ...stamp }),
    indexes: [{ keys: { isActive: 1, position: 1 } }],
  },
  timeSlots: {
    validator: schema(["method", "dayOfWeek", "start", "end", "capacity", "isActive"], {
      method: { bsonType: "string", enum: ["DELIVERY", "PICKUP"] },
      dayOfWeek: { bsonType: ["int", "long", "double"], minimum: 0, maximum: 6 },
      start: { bsonType: ["int", "long", "double"], minimum: 0, maximum: 1439 },
      end: { bsonType: ["int", "long", "double"], minimum: 1, maximum: 1440 },
      capacity: { bsonType: ["int", "long", "double"], minimum: 1 },
      isActive: "bool",
      ...stamp,
    }),
    indexes: [{ keys: { method: 1, dayOfWeek: 1, start: 1 } }],
  },
  closures: {
    validator: schema(["date", "appliesTo"], { date: "string", reason: "string", appliesTo: { bsonType: "string", enum: ["ALL", "DELIVERY", "PICKUP"] }, createdAt: "date" }),
    indexes: [{ keys: { date: 1 }, options: { unique: true } }],
  },
  pickupLocations: {
    validator: schema(["name", "address", "isActive"], { name: "string", address: "string", isActive: "bool", ...stamp }),
    indexes: [{ keys: { isActive: 1 } }],
  },
  inventoryItems: {
    validator: schema(["name", "unit", "onHand", "isActive"], { name: "string", unit: "string", onHand: { bsonType: ["int", "long", "double"], minimum: 0 }, reorderLevel: ["int", "long", "double"], isActive: "bool", ...stamp }),
    indexes: [{ keys: { name: 1 } }, { keys: { isActive: 1, kind: 1 } }],
  },
  inventoryMovements: {
    validator: schema(["itemId", "delta", "reason", "createdAt"], { itemId: "string", delta: ["int", "long", "double"], balanceAfter: ["int", "long", "double"], reason: "string", createdAt: "date" }),
    indexes: [{ keys: { itemId: 1, createdAt: -1 } }],
  },
  notifications: {
    validator: schema(["userId", "type", "title", "createdAt"], { userId: "string", type: "string", title: "string", body: "string", href: ["string", "null"], readAt: ["date", "null"], createdAt: "date" }),
    indexes: [
      { keys: { userId: 1, createdAt: -1 } },
      { keys: { userId: 1, sourceKey: 1 }, options: { unique: true, partialFilterExpression: { sourceKey: { $type: "string" } } } },
      // Notifications delete themselves after 90 days.
      { keys: { createdAt: 1 }, options: { expireAfterSeconds: 90 * 24 * 60 * 60 } },
    ],
  },
  newsletterSubscribers: {
    validator: schema(["email", "status"], { email: "string", status: { bsonType: "string", enum: ["subscribed", "unsubscribed"] }, ...stamp }),
    indexes: [{ keys: { email: 1 }, options: { unique: true } }],
  },
  contactMessages: {
    validator: schema(["name", "email", "message", "status", "createdAt"], { name: "string", email: "string", message: "string", status: { bsonType: "string", enum: ["new", "read", "archived"] }, createdAt: "date" }),
    indexes: [{ keys: { status: 1, createdAt: -1 } }],
  },
  pendingUploads: {
    validator: schema(["provider", "publicId", "purpose", "createdAt"], { provider: "string", publicId: "string", purpose: "string", createdAt: "date" }),
    indexes: [{ keys: { publicId: 1 }, options: { unique: true } }, { keys: { createdAt: 1 } }],
  },
};

export async function syncMongo(db: Db, log: (line: string) => void = console.log): Promise<void> {
  const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((entry) => entry.name));
  for (const [name, definition] of Object.entries(definitions)) {
    if (existing.has(name)) {
      await db.command({ collMod: name, validator: definition.validator, validationLevel: "moderate" });
    } else {
      await db.createCollection(name, { validator: definition.validator, validationLevel: "moderate" });
    }
    for (const index of definition.indexes) {
      await db.collection(name).createIndex(index.keys, index.options);
    }
    log(`  ${existing.has(name) ? "updated" : "created"}  ${name}  (${definition.indexes.length} index${definition.indexes.length === 1 ? "" : "es"})`);
  }
}

export default async function main() {
  const db = await mongoDb();
  console.log(`Syncing MongoDB database "${db.databaseName}"`);
  await syncMongo(db);
  await closeMongo();
  console.log("Done.");
}
