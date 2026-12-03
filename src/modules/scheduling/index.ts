import "server-only";
import { dateKeyToDbDate, type DateKey } from "@/lib/dates";
import { errors } from "@/lib/result";
import { cached, invalidate, tags } from "@/server/cache";
import { fromDoc } from "@/server/db/collections";
import { col, newId, toObjectId } from "@/server/db/mongo";
import { prisma, type Tx } from "@/server/db/prisma";
import { getSettings, getSettingsFresh } from "@/modules/settings";
import { slotKey, type ScheduleConfig } from "@/modules/scheduling/rules";
import {
  closureInputSchema,
  deliveryZoneInputSchema,
  pickupLocationInputSchema,
  timeSlotInputSchema,
  type Closure,
  type ClosureInput,
  type DeliveryZone,
  type DeliveryZoneInput,
  type FulfilmentMethodValue,
  type PickupLocation,
  type PickupLocationInput,
  type TimeSlot,
  type TimeSlotInput,
} from "@/modules/scheduling/types";

export * from "@/modules/scheduling/types";
export * from "@/modules/scheduling/rules";

// ─────────────────────────────── Reads ───────────────────────────────

async function readZones(): Promise<DeliveryZone[]> {
  const docs = await (await col("deliveryZones")).find({}).sort({ position: 1, name: 1 }).toArray();
  return docs.map((doc) => fromDoc(doc) as DeliveryZone);
}
async function readSlots(): Promise<TimeSlot[]> {
  const docs = await (await col("timeSlots")).find({}).sort({ method: 1, dayOfWeek: 1, start: 1 }).toArray();
  return docs.map((doc) => fromDoc(doc) as TimeSlot);
}
async function readClosures(): Promise<Closure[]> {
  const docs = await (await col("closures")).find({}).sort({ date: 1 }).toArray();
  return docs.map((doc) => fromDoc(doc) as Closure);
}
async function readPickupLocations(): Promise<PickupLocation[]> {
  const docs = await (await col("pickupLocations")).find({}).sort({ name: 1 }).toArray();
  return docs.map((doc) => fromDoc(doc) as PickupLocation);
}

const zonesCached = cached(readZones, ["delivery:zones"], { tags: [tags.delivery] });
const slotsCached = cached(readSlots, ["delivery:slots"], { tags: [tags.delivery] });
const closuresCached = cached(readClosures, ["delivery:closures"], { tags: [tags.delivery] });
const pickupCached = cached(readPickupLocations, ["delivery:pickup"], { tags: [tags.delivery] });

export async function listDeliveryZones(options: { activeOnly?: boolean } = {}): Promise<DeliveryZone[]> {
  const zones = await zonesCached();
  return options.activeOnly ? zones.filter((zone) => zone.isActive) : zones;
}

export async function getDeliveryZone(id: string | null | undefined): Promise<DeliveryZone | null> {
  if (!id) return null;
  return (await zonesCached()).find((zone) => zone.id === id) ?? null;
}

export function listTimeSlots(): Promise<TimeSlot[]> {
  return slotsCached();
}

export function listClosures(): Promise<Closure[]> {
  return closuresCached();
}

export async function listPickupLocations(options: { activeOnly?: boolean } = {}): Promise<PickupLocation[]> {
  const locations = await pickupCached();
  return options.activeOnly ? locations.filter((location) => location.isActive) : locations;
}

export async function getPickupLocation(id: string | null | undefined): Promise<PickupLocation | null> {
  if (!id) return null;
  return (await pickupCached()).find((location) => location.id === id) ?? null;
}

/** Everything the scheduling rules need. `fresh` bypasses the cache; order creation uses it. */
export async function getScheduleConfig(options: { fresh?: boolean } = {}): Promise<ScheduleConfig> {
  if (options.fresh) {
    const [prep, hours, slots, closures] = await Promise.all([getSettingsFresh("orderPreparation"), getSettingsFresh("hours"), readSlots(), readClosures()]);
    return { prep, hours, slots, closures };
  }
  const [prep, hours, slots, closures] = await Promise.all([getSettings("orderPreparation"), getSettings("hours"), slotsCached(), closuresCached()]);
  return { prep, hours, slots, closures };
}

// ─────────────────────────────── Slot capacity (PostgreSQL) ───────────────────────────────

/** Order states that occupy a place in a slot. Expired and cancelled orders free theirs. */
const OCCUPYING = ["PENDING_PAYMENT", "CONFIRMED", "IN_PRODUCTION", "READY_FOR_PICKUP", "OUT_FOR_DELIVERY", "COMPLETED"] as const;

/** Orders already placed for each window on a date: Map<"start-end", count>. */
export async function countSlotBookings(date: DateKey, method: FulfilmentMethodValue, client: Tx | typeof prisma = prisma): Promise<Map<string, number>> {
  const rows = await client.order.groupBy({
    by: ["slotStart", "slotEnd"],
    where: { scheduledDate: dateKeyToDbDate(date), fulfilmentMethod: method, status: { in: [...OCCUPYING] }, slotStart: { not: null } },
    _count: { _all: true },
  });
  const map = new Map<string, number>();
  for (const row of rows) {
    if (row.slotStart !== null && row.slotEnd !== null) map.set(slotKey(row.slotStart, row.slotEnd), row._count._all);
  }
  return map;
}

/** The key order creation locks on so two customers cannot both take the last place in a window. */
export function slotLockKey(date: DateKey, method: FulfilmentMethodValue, start: number, end: number): string {
  return `slot:${date}:${method}:${start}-${end}`;
}

// ─────────────────────────────── Staff writes ───────────────────────────────

export async function saveDeliveryZone(id: string | null, input: DeliveryZoneInput): Promise<DeliveryZone> {
  const data = deliveryZoneInputSchema.parse(input);
  const collection = await col("deliveryZones");
  const now = new Date();
  if (id) {
    const objectId = toObjectId(id);
    if (!objectId) throw errors.notFound("That delivery zone");
    const result = await collection.findOneAndUpdate({ _id: objectId }, { $set: { ...data, updatedAt: now } }, { returnDocument: "after" });
    if (!result) throw errors.notFound("That delivery zone");
    invalidate(tags.delivery);
    return fromDoc(result) as DeliveryZone;
  }
  const last = await collection.find({}).sort({ position: -1 }).limit(1).next();
  const doc = { _id: newId(), ...data, position: (last?.position ?? -1) + 1, isSample: false, createdAt: now, updatedAt: now };
  await collection.insertOne(doc);
  invalidate(tags.delivery);
  return fromDoc(doc) as DeliveryZone;
}

export async function deleteDeliveryZone(id: string): Promise<void> {
  const objectId = toObjectId(id);
  if (!objectId) throw errors.notFound("That delivery zone");
  await (await col("deliveryZones")).deleteOne({ _id: objectId });
  invalidate(tags.delivery);
}

export async function reorderDeliveryZones(orderedIds: string[]): Promise<void> {
  const operations = orderedIds
    .map((id, position) => ({ id: toObjectId(id), position }))
    .filter((entry): entry is { id: NonNullable<ReturnType<typeof toObjectId>>; position: number } => entry.id !== null)
    .map((entry) => ({ updateOne: { filter: { _id: entry.id }, update: { $set: { position: entry.position } } } }));
  if (operations.length) await (await col("deliveryZones")).bulkWrite(operations);
  invalidate(tags.delivery);
}

export async function saveTimeSlot(id: string | null, input: TimeSlotInput): Promise<TimeSlot> {
  const data = timeSlotInputSchema.parse(input);
  const collection = await col("timeSlots");
  const now = new Date();
  const clash = await collection.findOne({
    method: data.method,
    dayOfWeek: data.dayOfWeek,
    start: { $lt: data.end },
    end: { $gt: data.start },
    ...(id && toObjectId(id) ? { _id: { $ne: toObjectId(id)! } } : {}),
  });
  if (clash) throw errors.conflict("This window overlaps another one on the same day. Adjust the times so they do not overlap.");
  if (id) {
    const objectId = toObjectId(id);
    if (!objectId) throw errors.notFound("That time slot");
    const result = await collection.findOneAndUpdate({ _id: objectId }, { $set: { ...data, updatedAt: now } }, { returnDocument: "after" });
    if (!result) throw errors.notFound("That time slot");
    invalidate(tags.delivery);
    return fromDoc(result) as TimeSlot;
  }
  const doc = { _id: newId(), ...data, createdAt: now, updatedAt: now };
  await collection.insertOne(doc);
  invalidate(tags.delivery);
  return fromDoc(doc) as TimeSlot;
}

export async function deleteTimeSlot(id: string): Promise<void> {
  const objectId = toObjectId(id);
  if (!objectId) throw errors.notFound("That time slot");
  await (await col("timeSlots")).deleteOne({ _id: objectId });
  invalidate(tags.delivery);
}

export async function saveClosure(input: ClosureInput): Promise<Closure> {
  const data = closureInputSchema.parse(input);
  const collection = await col("closures");
  const now = new Date();
  const result = await collection.findOneAndUpdate(
    { date: data.date },
    { $set: { reason: data.reason, appliesTo: data.appliesTo }, $setOnInsert: { _id: newId(), date: data.date, createdAt: now } },
    { upsert: true, returnDocument: "after" },
  );
  invalidate(tags.delivery);
  return fromDoc(result!) as Closure;
}

export async function deleteClosure(id: string): Promise<void> {
  const objectId = toObjectId(id);
  if (!objectId) throw errors.notFound("That closure");
  await (await col("closures")).deleteOne({ _id: objectId });
  invalidate(tags.delivery);
}

export async function savePickupLocation(id: string | null, input: PickupLocationInput): Promise<PickupLocation> {
  const data = pickupLocationInputSchema.parse(input);
  const collection = await col("pickupLocations");
  const now = new Date();
  if (id) {
    const objectId = toObjectId(id);
    if (!objectId) throw errors.notFound("That pickup location");
    const result = await collection.findOneAndUpdate({ _id: objectId }, { $set: { ...data, updatedAt: now } }, { returnDocument: "after" });
    if (!result) throw errors.notFound("That pickup location");
    invalidate(tags.delivery);
    return fromDoc(result) as PickupLocation;
  }
  const doc = { _id: newId(), ...data, isSample: false, createdAt: now, updatedAt: now };
  await collection.insertOne(doc);
  invalidate(tags.delivery);
  return fromDoc(doc) as PickupLocation;
}

export async function deletePickupLocation(id: string): Promise<void> {
  const objectId = toObjectId(id);
  if (!objectId) throw errors.notFound("That pickup location");
  await (await col("pickupLocations")).deleteOne({ _id: objectId });
  invalidate(tags.delivery);
}
