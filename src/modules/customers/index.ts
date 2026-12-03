import "server-only";
import { normalisePhone } from "@/lib/phone";
import { errors } from "@/lib/result";
import { fromDoc } from "@/server/db/collections";
import { col, newId, toObjectId } from "@/server/db/mongo";
import { shortId } from "@/server/request";
import { listProductCardsByIds, type ProductCardData } from "@/modules/catalog";
import { MAX_ADDRESSES, addressInputSchema, type Address, type AddressInput, type CustomerProfile, type Notification, type NotificationType } from "@/modules/customers/types";

export * from "@/modules/customers/types";

/**
 * Customer profile data in MongoDB, keyed by the PostgreSQL account id (ARCHITECTURE §12.1).
 * Every function takes the account id from the caller's session: never pass an id from a request.
 */

// ─────────────────────────────── Profile ───────────────────────────────

/** The profile for an account, created on first use so sign-up never depends on MongoDB. */
export async function getProfile(userId: string): Promise<CustomerProfile> {
  const profiles = await col("customerProfiles");
  const now = new Date();
  const doc = await profiles.findOneAndUpdate(
    { userId },
    { $setOnInsert: { _id: newId(), userId, phone: null, addresses: [], marketingOptIn: false, adminNotes: [], createdAt: now, updatedAt: now } },
    { upsert: true, returnDocument: "after" },
  );
  return fromDoc(doc!) as CustomerProfile;
}

export async function updateProfile(userId: string, input: { phone: string; marketingOptIn: boolean }): Promise<CustomerProfile> {
  let phone: string | null = null;
  if (input.phone.trim()) {
    phone = normalisePhone(input.phone);
    if (!phone) throw errors.invalid("Please check the phone number.", { phone: ["Enter a valid phone number, for example 0803 123 4567."] });
  }
  await getProfile(userId);
  await (await col("customerProfiles")).updateOne({ userId }, { $set: { phone, marketingOptIn: input.marketingOptIn, updatedAt: new Date() } });
  return getProfile(userId);
}

// ─────────────────────────────── Addresses ───────────────────────────────

function cleanAddress(input: AddressInput): Omit<Address, "id"> {
  const data = addressInputSchema.parse(input);
  const phone = normalisePhone(data.recipientPhone);
  if (!phone) throw errors.invalid("Please check the phone number.", { recipientPhone: ["Enter a valid phone number, for example 0803 123 4567."] });
  return { ...data, recipientPhone: phone };
}

export async function listAddresses(userId: string): Promise<Address[]> {
  const profile = await getProfile(userId);
  return [...profile.addresses].sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
}

export async function saveAddress(userId: string, addressId: string | null, input: AddressInput): Promise<Address> {
  const data = cleanAddress(input);
  const profile = await getProfile(userId);
  let addresses = profile.addresses;
  let saved: Address;

  if (addressId) {
    const existing = addresses.find((address) => address.id === addressId);
    if (!existing) throw errors.notFound("That address");
    saved = { ...existing, ...data };
    addresses = addresses.map((address) => (address.id === addressId ? saved : address));
  } else {
    if (addresses.length >= MAX_ADDRESSES) throw errors.conflict(`You can save up to ${MAX_ADDRESSES} addresses. Remove one to add another.`);
    saved = { id: shortId(12), ...data, isDefault: data.isDefault || addresses.length === 0 };
    addresses = [...addresses, saved];
  }
  // Exactly one default.
  if (saved.isDefault) addresses = addresses.map((address) => ({ ...address, isDefault: address.id === saved.id }));
  else if (!addresses.some((address) => address.isDefault) && addresses[0]) addresses = addresses.map((address, index) => ({ ...address, isDefault: index === 0 }));

  await (await col("customerProfiles")).updateOne({ userId }, { $set: { addresses, updatedAt: new Date() } });
  return addresses.find((address) => address.id === saved.id) ?? saved;
}

export async function deleteAddress(userId: string, addressId: string): Promise<void> {
  const profile = await getProfile(userId);
  let addresses = profile.addresses.filter((address) => address.id !== addressId);
  if (addresses.length === profile.addresses.length) throw errors.notFound("That address");
  if (!addresses.some((address) => address.isDefault) && addresses[0]) addresses = addresses.map((address, index) => ({ ...address, isDefault: index === 0 }));
  await (await col("customerProfiles")).updateOne({ userId }, { $set: { addresses, updatedAt: new Date() } });
}

export async function setDefaultAddress(userId: string, addressId: string): Promise<void> {
  const profile = await getProfile(userId);
  if (!profile.addresses.some((address) => address.id === addressId)) throw errors.notFound("That address");
  const addresses = profile.addresses.map((address) => ({ ...address, isDefault: address.id === addressId }));
  await (await col("customerProfiles")).updateOne({ userId }, { $set: { addresses, updatedAt: new Date() } });
}

// ─────────────────────────────── Wishlist ───────────────────────────────

export async function getWishlistIds(userId: string): Promise<string[]> {
  const doc = await (await col("wishlists")).findOne({ userId });
  return doc?.items.map((item) => item.productId) ?? [];
}

/** Published products on the wishlist, newest first. Products that have been removed from sale are left out. */
export async function getWishlist(userId: string): Promise<ProductCardData[]> {
  const doc = await (await col("wishlists")).findOne({ userId });
  if (!doc) return [];
  const ids = [...doc.items].sort((a, b) => b.addedAt.getTime() - a.addedAt.getTime()).map((item) => item.productId);
  return listProductCardsByIds(ids);
}

/** Adds the product if absent, removes it if present. Returns whether it is now on the list. */
export async function toggleWishlist(userId: string, productId: string): Promise<boolean> {
  if (!toObjectId(productId)) throw errors.notFound("That product");
  const wishlists = await col("wishlists");
  const removed = await wishlists.updateOne({ userId, "items.productId": productId }, { $pull: { items: { productId } }, $set: { updatedAt: new Date() } });
  if (removed.modifiedCount === 1) return false;
  const now = new Date();
  await wishlists.updateOne(
    { userId },
    { $push: { items: { $each: [{ productId, addedAt: now }], $slice: -200 } }, $set: { updatedAt: now }, $setOnInsert: { _id: newId(), userId } },
    { upsert: true },
  );
  return true;
}

export async function removeFromWishlist(userId: string, productId: string): Promise<void> {
  await (await col("wishlists")).updateOne({ userId }, { $pull: { items: { productId } }, $set: { updatedAt: new Date() } });
}

// ─────────────────────────────── Notifications ───────────────────────────────

/**
 * Adds an in-app notification. `sourceKey` makes it safe to repeat: the same key never creates
 * a second notification (the outbox may deliver an event more than once).
 */
export async function notifyUser(input: { userId: string; type: NotificationType; title: string; body: string; href: string | null; sourceKey: string }): Promise<void> {
  const now = new Date();
  await (await col("notifications")).updateOne(
    { userId: input.userId, sourceKey: input.sourceKey } as never,
    { $setOnInsert: { _id: newId(), userId: input.userId, type: input.type, title: input.title, body: input.body, href: input.href, readAt: null, createdAt: now, sourceKey: input.sourceKey } as never },
    { upsert: true },
  );
}

export async function listNotifications(userId: string, limit = 40): Promise<Notification[]> {
  const docs = await (await col("notifications")).find({ userId }).sort({ createdAt: -1 }).limit(limit).toArray();
  return docs.map((doc) => fromDoc(doc) as Notification);
}

export async function countUnreadNotifications(userId: string): Promise<number> {
  return (await col("notifications")).countDocuments({ userId, readAt: null });
}

export async function markNotificationsRead(userId: string, ids?: string[]): Promise<void> {
  const notifications = await col("notifications");
  const now = new Date();
  if (!ids) {
    await notifications.updateMany({ userId, readAt: null }, { $set: { readAt: now } });
    return;
  }
  const objectIds = ids.map(toObjectId).filter((id): id is NonNullable<typeof id> => id !== null);
  if (objectIds.length) await notifications.updateMany({ userId, _id: { $in: objectIds } }, { $set: { readAt: now } });
}

// ─────────────────────────────── Staff ───────────────────────────────

export async function addAdminNote(userId: string, text: string, author: { id: string; name: string }): Promise<void> {
  const trimmed = text.trim().slice(0, 2000);
  if (!trimmed) throw errors.invalid("Write a note first.");
  await getProfile(userId);
  await (await col("customerProfiles")).updateOne(
    { userId },
    { $push: { adminNotes: { $each: [{ id: shortId(12), text: trimmed, authorId: author.id, authorName: author.name, createdAt: new Date() }], $slice: -200 } }, $set: { updatedAt: new Date() } },
  );
}

export async function deleteAdminNote(userId: string, noteId: string): Promise<void> {
  await (await col("customerProfiles")).updateOne({ userId }, { $pull: { adminNotes: { id: noteId } }, $set: { updatedAt: new Date() } });
}

/** Profiles for several accounts at once, keyed by account id. Missing profiles are simply absent. */
export async function getProfilesByUserIds(userIds: string[]): Promise<Map<string, CustomerProfile>> {
  if (userIds.length === 0) return new Map();
  const docs = await (await col("customerProfiles")).find({ userId: { $in: userIds } }).toArray();
  return new Map(docs.map((doc) => [doc.userId, fromDoc(doc) as CustomerProfile]));
}

/** Removes everything MongoDB holds about an account (ARCHITECTURE §8.7). Orders in PostgreSQL are kept. */
export async function deleteCustomerData(userId: string): Promise<void> {
  await Promise.all([
    (await col("customerProfiles")).deleteOne({ userId }),
    (await col("wishlists")).deleteOne({ userId }),
    (await col("carts")).deleteMany({ userId }),
    (await col("notifications")).deleteMany({ userId }),
    (await col("reviews")).updateMany({ userId }, { $set: { authorName: "Former customer", userId: `deleted:${userId.slice(0, 8)}` } }),
  ]);
}
