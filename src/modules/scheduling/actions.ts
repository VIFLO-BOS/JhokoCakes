"use server";

import { z } from "zod";
import { compareDateKeys, dateKeyAt, formatDateKey, formatSlot, isDateKey, WEEKDAY_NAMES } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { errors } from "@/lib/result";
import { action } from "@/server/action";
import { audit } from "@/server/audit";
import { RATE_LIMITS } from "@/server/rate-limit";
import {
  deleteClosure,
  deleteDeliveryZone,
  deletePickupLocation,
  deleteTimeSlot,
  getDeliveryZone,
  getPickupLocation,
  listClosures,
  listTimeSlots,
  reorderDeliveryZones,
  saveClosure,
  saveDeliveryZone,
  savePickupLocation,
  saveTimeSlot,
} from "@/modules/scheduling";
import { closureInputSchema, deliveryZoneInputSchema, pickupLocationInputSchema, timeSlotInputSchema } from "@/modules/scheduling/types";

/** Delivery set-up: zones, time windows, closures and pickup locations. All need `delivery:configure` (the owner). */

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, "Unknown item");
const configure = { access: "delivery:configure", rateLimit: RATE_LIMITS.staffWrite } as const;

// ─────────────────────────────── Zones ───────────────────────────────

export const saveDeliveryZoneAction = action(
  { name: "delivery.zone.save", ...configure, input: z.object({ id: objectId.nullable(), data: deliveryZoneInputSchema }) },
  async ({ input, user, ip }) => {
    const before = input.id ? await getDeliveryZone(input.id) : null;
    if (input.id && !before) throw errors.notFound("That delivery zone");
    const zone = await saveDeliveryZone(input.id, input.data);
    await audit({
      actor: user,
      action: before ? "delivery_zone.update" : "delivery_zone.create",
      entityType: "deliveryZone",
      entityId: zone.id,
      summary: before ? `Updated delivery zone "${zone.name}"${before.fee !== zone.fee ? ` (fee ${formatMoney(before.fee)} to ${formatMoney(zone.fee)})` : ""}` : `Created delivery zone "${zone.name}"`,
      changes: {
        ...(before ? { from: { name: before.name, fee: before.fee, minOrder: before.minOrder, freeDeliveryAbove: before.freeDeliveryAbove, sameDayAllowed: before.sameDayAllowed, extraLeadTimeHours: before.extraLeadTimeHours, isActive: before.isActive } } : {}),
        to: { name: zone.name, fee: zone.fee, minOrder: zone.minOrder, freeDeliveryAbove: zone.freeDeliveryAbove, sameDayAllowed: zone.sameDayAllowed, extraLeadTimeHours: zone.extraLeadTimeHours, isActive: zone.isActive },
      },
      ip,
    });
    return { id: zone.id };
  },
);

export const deleteDeliveryZoneAction = action({ name: "delivery.zone.delete", ...configure, input: z.object({ id: objectId }) }, async ({ input, user, ip }) => {
  const before = await getDeliveryZone(input.id);
  if (!before) throw errors.notFound("That delivery zone");
  await deleteDeliveryZone(input.id);
  await audit({ actor: user, action: "delivery_zone.delete", entityType: "deliveryZone", entityId: input.id, summary: `Deleted delivery zone "${before.name}"`, changes: { name: before.name, fee: before.fee }, ip });
  return { id: input.id };
});

export const reorderDeliveryZonesAction = action(
  { name: "delivery.zone.reorder", ...configure, input: z.object({ orderedIds: z.array(objectId).min(1).max(200) }) },
  async ({ input, user, ip }) => {
    await reorderDeliveryZones(input.orderedIds);
    await audit({ actor: user, action: "delivery_zone.reorder", entityType: "deliveryZone", summary: "Changed the display order of delivery zones", changes: { orderedIds: input.orderedIds }, ip });
    return { count: input.orderedIds.length };
  },
);

// ─────────────────────────────── Time windows ───────────────────────────────

export const saveTimeSlotAction = action(
  { name: "delivery.slot.save", ...configure, input: z.object({ id: objectId.nullable(), data: timeSlotInputSchema }) },
  async ({ input, user, ip }) => {
    const slot = await saveTimeSlot(input.id, input.data);
    await audit({
      actor: user,
      action: input.id ? "time_slot.update" : "time_slot.create",
      entityType: "timeSlot",
      entityId: slot.id,
      summary: `${input.id ? "Updated" : "Added"} the ${slot.method === "DELIVERY" ? "delivery" : "pickup"} window ${formatSlot(slot.start, slot.end)} on ${WEEKDAY_NAMES[slot.dayOfWeek]}`,
      changes: { method: slot.method, dayOfWeek: slot.dayOfWeek, start: slot.start, end: slot.end, capacity: slot.capacity, isActive: slot.isActive },
      ip,
    });
    return { id: slot.id };
  },
);

export const deleteTimeSlotAction = action({ name: "delivery.slot.delete", ...configure, input: z.object({ id: objectId }) }, async ({ input, user, ip }) => {
  const before = (await listTimeSlots()).find((slot) => slot.id === input.id);
  if (!before) throw errors.notFound("That time window");
  await deleteTimeSlot(input.id);
  await audit({
    actor: user,
    action: "time_slot.delete",
    entityType: "timeSlot",
    entityId: input.id,
    summary: `Deleted the ${before.method === "DELIVERY" ? "delivery" : "pickup"} window ${formatSlot(before.start, before.end)} on ${WEEKDAY_NAMES[before.dayOfWeek]}`,
    ip,
  });
  return { id: input.id };
});

// ─────────────────────────────── Closures ───────────────────────────────

export const saveClosureAction = action({ name: "delivery.closure.save", ...configure, input: closureInputSchema }, async ({ input, user, ip }) => {
  if (!isDateKey(input.date)) throw errors.invalid("Choose a valid date.", { date: ["Choose a valid date."] });
  if (compareDateKeys(input.date, dateKeyAt(new Date())) < 0) throw errors.invalid("A closure cannot be in the past.", { date: ["Choose today or a later date."] });
  const closure = await saveClosure(input);
  await audit({
    actor: user,
    action: "closure.save",
    entityType: "closure",
    entityId: closure.id,
    summary: `Closed ${closure.appliesTo === "ALL" ? "the shop" : closure.appliesTo === "DELIVERY" ? "delivery" : "pickup"} on ${formatDateKey(closure.date, "medium")}`,
    changes: { date: closure.date, reason: closure.reason, appliesTo: closure.appliesTo },
    ip,
  });
  return { id: closure.id };
});

export const deleteClosureAction = action({ name: "delivery.closure.delete", ...configure, input: z.object({ id: objectId }) }, async ({ input, user, ip }) => {
  const before = (await listClosures()).find((closure) => closure.id === input.id);
  if (!before) throw errors.notFound("That closure");
  await deleteClosure(input.id);
  await audit({ actor: user, action: "closure.delete", entityType: "closure", entityId: input.id, summary: `Removed the closure on ${formatDateKey(before.date, "medium")}`, ip });
  return { id: input.id };
});

// ─────────────────────────────── Pickup locations ───────────────────────────────

export const savePickupLocationAction = action(
  { name: "delivery.pickup.save", ...configure, input: z.object({ id: objectId.nullable(), data: pickupLocationInputSchema }) },
  async ({ input, user, ip }) => {
    const before = input.id ? await getPickupLocation(input.id) : null;
    if (input.id && !before) throw errors.notFound("That pickup location");
    const location = await savePickupLocation(input.id, input.data);
    await audit({
      actor: user,
      action: before ? "pickup_location.update" : "pickup_location.create",
      entityType: "pickupLocation",
      entityId: location.id,
      summary: `${before ? "Updated" : "Added"} pickup location "${location.name}"`,
      changes: { name: location.name, address: location.address, isActive: location.isActive },
      ip,
    });
    return { id: location.id };
  },
);

export const deletePickupLocationAction = action({ name: "delivery.pickup.delete", ...configure, input: z.object({ id: objectId }) }, async ({ input, user, ip }) => {
  const before = await getPickupLocation(input.id);
  if (!before) throw errors.notFound("That pickup location");
  await deletePickupLocation(input.id);
  await audit({ actor: user, action: "pickup_location.delete", entityType: "pickupLocation", entityId: input.id, summary: `Deleted pickup location "${before.name}"`, ip });
  return { id: input.id };
});
