import { addDays, compareDateKeys, dateKeyAt, dayOfWeek, formatDateKey, formatSlot, instantOf, minutesOfDayAt, type DateKey } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { HoursSettings, OrderPreparationSettings } from "@/modules/settings/types";
import type { AvailabilityResult, Closure, DateOption, DeliveryQuote, DeliveryZone, FulfilmentMethodValue, FulfilmentProblem, SlotOption, TimeSlot } from "@/modules/scheduling/types";

/**
 * Scheduling rules (ARCHITECTURE §9.4): pure functions over configuration and the current time.
 * "When can this cart be fulfilled?" is answered here once, for the product page, the cart,
 * the checkout date picker and order creation alike.
 *
 * All times are business time (Africa/Lagos). Slot capacity counts are supplied by the caller,
 * who reads them from PostgreSQL.
 */

export type ScheduleConfig = {
  prep: OrderPreparationSettings;
  hours: HoursSettings;
  slots: TimeSlot[];
  closures: Closure[];
};

export type ScheduleRequest = {
  now: Date;
  method: FulfilmentMethodValue;
  /** Longest lead time among the cart's items, in hours. */
  leadTimeHours: number;
  /** True only when every item in the cart allows same-day fulfilment. */
  allSameDayEligible: boolean;
  /** The chosen delivery zone, for delivery orders. */
  zone?: Pick<DeliveryZone, "sameDayAllowed" | "extraLeadTimeHours"> | null;
};

export const OPENING_HOURS_SLOT_ID = "opening-hours";

/** Id used for slot bookings: slots are identified by their window, not their document id. */
export function slotKey(start: number, end: number): string {
  return `${start}-${end}`;
}

function isClosed(date: DateKey, method: FulfilmentMethodValue, config: ScheduleConfig): Closure | null {
  return config.closures.find((closure) => closure.date === date && (closure.appliesTo === "ALL" || closure.appliesTo === method)) ?? null;
}

/**
 * The windows offered for a method on a weekday. When staff have configured no slots at all for a
 * method, opening hours act as one all-day window so the shop is never unorderable by accident.
 */
function windowsFor(date: DateKey, method: FulfilmentMethodValue, config: ScheduleConfig): { id: string; start: number; end: number; capacity: number }[] {
  const weekday = dayOfWeek(date);
  const configuredForMethod = config.slots.filter((slot) => slot.method === method && slot.isActive);
  if (configuredForMethod.length > 0) {
    return configuredForMethod
      .filter((slot) => slot.dayOfWeek === weekday)
      .sort((a, b) => a.start - b.start)
      .map((slot) => ({ id: slot.id, start: slot.start, end: slot.end, capacity: slot.capacity }));
  }
  const day = config.hours.days.find((entry) => entry.day === weekday);
  if (!day || day.closed) return [];
  return [{ id: OPENING_HOURS_SLOT_ID, start: day.open, end: day.close, capacity: 1000 }];
}

/** The earliest instant an order placed now could be ready, and whether same-day is on the table. */
export function readiness(request: ScheduleRequest, config: ScheduleConfig): { readyAt: Date; sameDayPossible: boolean; leadTimeHours: number } {
  const { now, prep } = { now: request.now, prep: config.prep };
  const today = dateKeyAt(now);
  const minutesNow = minutesOfDayAt(now);
  const leadTimeHours = request.leadTimeHours + (request.method === "DELIVERY" ? (request.zone?.extraLeadTimeHours ?? 0) : 0);

  const sameDayPossible =
    prep.sameDayEnabled &&
    request.allSameDayEligible &&
    minutesNow <= prep.sameDayCutoffMinutes &&
    (request.method === "PICKUP" || request.zone === undefined || request.zone === null || request.zone.sameDayAllowed);

  // After the daily cut-off, the order counts as placed at the start of the next day.
  const pastCutoff = minutesNow > prep.dailyCutoffMinutes;
  const clockStart = pastCutoff && !sameDayPossible ? instantOf(addDays(today, 1), 0) : now;
  let readyAt = new Date(clockStart.getTime() + leadTimeHours * 3_600_000);

  // Without same-day eligibility the earliest possible day is tomorrow, however short the lead time.
  if (!sameDayPossible) {
    const tomorrowStart = instantOf(addDays(today, 1), 0);
    if (readyAt.getTime() < tomorrowStart.getTime()) readyAt = tomorrowStart;
  }
  return { readyAt, sameDayPossible, leadTimeHours };
}

/** Why a date cannot be chosen, or null when it can (ignoring slot capacity). */
function dateProblem(date: DateKey, request: ScheduleRequest, config: ScheduleConfig, readyAt: Date): string | null {
  const today = dateKeyAt(request.now);
  const readyDate = dateKeyAt(readyAt);
  if (compareDateKeys(date, readyDate) < 0) return "We need more notice to prepare this order.";
  if (compareDateKeys(date, addDays(today, config.prep.maxDaysAhead)) > 0) return `Orders can be scheduled up to ${config.prep.maxDaysAhead} days ahead.`;
  const closure = isClosed(date, request.method, config);
  if (closure) return closure.reason ? `Closed: ${closure.reason}` : "We are closed on this day.";
  const windows = windowsFor(date, request.method, config);
  if (windows.length === 0) return request.method === "DELIVERY" ? "No deliveries on this day." : "No pickups on this day.";
  const readyMinutes = date === readyDate ? minutesOfDayAt(readyAt) : 0;
  // A window is usable when the order can be ready before the window closes.
  if (!windows.some((window) => window.end > readyMinutes)) return "We need more notice to prepare this order.";
  return null;
}

/** The first date the request could be fulfilled, plus the calendar from there on. */
export function availability(request: ScheduleRequest, config: ScheduleConfig, daysToList = 21): AvailabilityResult {
  const { readyAt, sameDayPossible, leadTimeHours } = readiness(request, config);
  const today = dateKeyAt(request.now);
  const lastDate = addDays(today, config.prep.maxDaysAhead);
  let cursor = dateKeyAt(readyAt);
  let earliestDate: DateKey | null = null;
  const dates: DateOption[] = [];

  while (compareDateKeys(cursor, lastDate) <= 0 && dates.length < daysToList) {
    const reason = dateProblem(cursor, request, config, readyAt);
    if (!reason && !earliestDate) earliestDate = cursor;
    // Start listing at the first usable date so the picker does not open on a run of closed days.
    if (earliestDate) dates.push({ date: cursor, label: formatDateKey(cursor, "short"), available: !reason, reason });
    cursor = addDays(cursor, 1);
  }

  return { earliestDate, sameDayPossible: sameDayPossible && earliestDate === today, dates, leadTimeHours };
}

/** The windows for one date with places left. `bookings` maps slotKey(start, end) to orders already placed. */
export function slotsForDate(date: DateKey, request: ScheduleRequest, config: ScheduleConfig, bookings: ReadonlyMap<string, number>): SlotOption[] {
  const { readyAt } = readiness(request, config);
  const problem = dateProblem(date, request, config, readyAt);
  const readyDate = dateKeyAt(readyAt);
  const readyMinutes = date === readyDate ? minutesOfDayAt(readyAt) : 0;

  return windowsFor(date, request.method, config).map((window) => {
    const booked = bookings.get(slotKey(window.start, window.end)) ?? 0;
    const remaining = Math.max(0, window.capacity - booked);
    let reason: string | null = problem;
    if (!reason && window.end <= readyMinutes) reason = "Too soon to prepare your order.";
    if (!reason && remaining <= 0) reason = "Fully booked.";
    return {
      id: window.id,
      start: window.start,
      end: window.end,
      label: window.id === OPENING_HOURS_SLOT_ID ? `Any time, ${formatSlot(window.start, window.end)}` : formatSlot(window.start, window.end),
      remaining,
      available: reason === null,
      reason,
    };
  });
}

/**
 * Final check used inside order creation: is this exact date and window valid right now?
 * Returns a sentence for the customer when it is not.
 */
export function validateChoice(date: DateKey, start: number, end: number, request: ScheduleRequest, config: ScheduleConfig, bookedInSlot: number): { ok: true; slotLabel: string } | { ok: false; message: string } {
  const slots = slotsForDate(date, request, config, new Map([[slotKey(start, end), bookedInSlot]]));
  const slot = slots.find((candidate) => candidate.start === start && candidate.end === end);
  if (!slot) return { ok: false, message: "That time is no longer offered. Please choose another." };
  if (!slot.available) {
    return { ok: false, message: slot.reason === "Fully booked." ? "That time has just filled up. Please choose another." : `That time is not available: ${slot.reason ?? "please choose another."}` };
  }
  return { ok: true, slotLabel: slot.label };
}

// ─────────────────────────────── Delivery ───────────────────────────────

export type QuoteLine = { id: string; name: string; lineTotal: number; allowsPickup: boolean; allowsDelivery: boolean; excludedZoneIds: string[] };

/** Fee and restrictions for a fulfilment choice. `zone` is the chosen zone (already looked up), or null. */
export function quoteDelivery(method: FulfilmentMethodValue, zone: DeliveryZone | null, lines: QuoteLine[], discountedSubtotal: number, options: { freeDeliveryCoupon?: boolean; pickupAvailable?: boolean } = {}): DeliveryQuote {
  const problems: FulfilmentProblem[] = [];

  if (method === "PICKUP") {
    const blocked = lines.filter((line) => !line.allowsPickup);
    if (blocked.length) {
      problems.push({ code: "method_not_allowed", message: `${listNames(blocked)} cannot be collected and must be delivered.`, lineIds: blocked.map((line) => line.id) });
    }
    if (options.pickupAvailable === false) problems.push({ code: "no_pickup_location", message: "Pickup is not available at the moment. Please choose delivery." });
    return { method, zoneId: null, zoneName: null, fee: 0, freeByThreshold: false, problems };
  }

  const blocked = lines.filter((line) => !line.allowsDelivery);
  if (blocked.length) {
    problems.push({ code: "method_not_allowed", message: `${listNames(blocked)} is available for pickup only.`, lineIds: blocked.map((line) => line.id) });
  }
  if (!zone) {
    problems.push({ code: "no_zone", message: "Choose your delivery area to see the fee." });
    return { method, zoneId: null, zoneName: null, fee: 0, freeByThreshold: false, problems };
  }
  if (!zone.isActive) problems.push({ code: "zone_inactive", message: "We are not delivering to that area at the moment." });

  const excluded = lines.filter((line) => line.excludedZoneIds.includes(zone.id));
  if (excluded.length) {
    problems.push({ code: "zone_excluded", message: `${listNames(excluded)} cannot be delivered to ${zone.name}.`, lineIds: excluded.map((line) => line.id) });
  }
  if (discountedSubtotal < zone.minOrder) {
    problems.push({ code: "below_minimum", message: `The minimum order for delivery to ${zone.name} is ${formatMoney(zone.minOrder)}.` });
  }

  const freeByThreshold = zone.freeDeliveryAbove !== null && discountedSubtotal >= zone.freeDeliveryAbove;
  const fee = freeByThreshold || options.freeDeliveryCoupon ? 0 : zone.fee;
  return { method, zoneId: zone.id, zoneName: zone.name, fee, freeByThreshold, problems };
}

function listNames(lines: { name: string }[]): string {
  const names = lines.map((line) => line.name);
  if (names.length <= 1) return names[0] ?? "An item";
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
}
