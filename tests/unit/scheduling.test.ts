import { describe, expect, it } from "vitest";
import { instantOf } from "@/lib/dates";
import { availability, quoteDelivery, slotsForDate, validateChoice, type ScheduleConfig, type ScheduleRequest } from "@/modules/scheduling/rules";
import type { DeliveryZone, TimeSlot } from "@/modules/scheduling/types";
import { DEFAULT_SETTINGS } from "@/modules/settings/types";

const now = new Date("2026-12-01T00:00:00Z");
const slot = (method: "DELIVERY" | "PICKUP", dayOfWeek: number, start: number, end: number, capacity = 2): TimeSlot => ({
  id: `${method}-${dayOfWeek}-${start}`,
  method,
  dayOfWeek,
  start,
  end,
  capacity,
  isActive: true,
  createdAt: now,
  updatedAt: now,
});

// Monday to Saturday, two delivery windows a day.
const slots = [1, 2, 3, 4, 5, 6].flatMap((day) => [slot("DELIVERY", day, 600, 780), slot("DELIVERY", day, 960, 1140)]);
const config: ScheduleConfig = { prep: DEFAULT_SETTINGS.orderPreparation, hours: DEFAULT_SETTINGS.hours, slots, closures: [] };

// Monday 7 December 2026.
const mondayAt = (hour: number, minute = 0) => instantOf("2026-12-07", hour * 60 + minute);
const request = (overrides: Partial<ScheduleRequest>): ScheduleRequest => ({ now: mondayAt(10), method: "DELIVERY", leadTimeHours: 48, allSameDayEligible: false, zone: null, ...overrides });

describe("availability", () => {
  it("adds the lead time to now", () => {
    // Monday 10:00 + 48h = Wednesday 10:00: the 10:00 to 13:00 window still works.
    expect(availability(request({}), config).earliestDate).toBe("2026-12-09");
  });

  it("starts the clock the next morning after the daily cut-off", () => {
    // Monday 18:00 is past the 17:00 cut-off: the clock starts Tuesday 00:00; +24h = Wednesday.
    expect(availability(request({ now: mondayAt(18), leadTimeHours: 24 }), config).earliestDate).toBe("2026-12-09");
    // Before the cut-off the same order could be ready on Tuesday.
    expect(availability(request({ now: mondayAt(9), leadTimeHours: 24 }), config).earliestDate).toBe("2026-12-08");
  });

  it("allows today only when every item and the zone allow it, before the same-day cut-off", () => {
    const zone = { sameDayAllowed: true, extraLeadTimeHours: 0 };
    const sameDay = availability(request({ leadTimeHours: 2, allSameDayEligible: true, zone }), config);
    expect(sameDay.earliestDate).toBe("2026-12-07");
    expect(sameDay.sameDayPossible).toBe(true);
    // After 11:00 same-day closes.
    expect(availability(request({ now: mondayAt(11, 30), leadTimeHours: 2, allSameDayEligible: true, zone }), config).earliestDate).toBe("2026-12-08");
    // A zone that does not take same-day orders.
    expect(availability(request({ leadTimeHours: 2, allSameDayEligible: true, zone: { sameDayAllowed: false, extraLeadTimeHours: 0 } }), config).earliestDate).toBe("2026-12-08");
  });

  it("skips Sundays (no windows) and closures", () => {
    // Friday 10:00 + 48h = Sunday: no deliveries; first is Monday.
    expect(availability(request({ now: instantOf("2026-12-11", 600) }), config).earliestDate).toBe("2026-12-14");
    const closed = { ...config, closures: [{ id: "c", date: "2026-12-09", reason: "Staff training", appliesTo: "ALL" as const, createdAt: now }] };
    const result = availability(request({}), closed);
    expect(result.earliestDate).toBe("2026-12-10");
  });

  it("falls back to opening hours when no windows are configured for a method", () => {
    const result = availability(request({ method: "PICKUP" }), config);
    expect(result.earliestDate).toBe("2026-12-09");
    const pickup = slotsForDate("2026-12-09", request({ method: "PICKUP" }), config, new Map());
    expect(pickup).toHaveLength(1);
    expect(pickup[0]).toMatchObject({ start: 540, end: 1080, available: true });
  });
});

describe("slots", () => {
  it("removes windows that are full or end before the order can be ready", () => {
    // Ready Wednesday 10:00: the morning window (10:00 to 13:00) ends after that, so it is fine.
    const full = new Map([["600-780", 2]]);
    const wednesday = slotsForDate("2026-12-09", request({}), config, full);
    expect(wednesday.map((entry) => [entry.start, entry.available])).toEqual([
      [600, false],
      [960, true],
    ]);
    expect(wednesday[0]?.reason).toBe("Fully booked.");
  });

  it("confirms or rejects an exact choice at order time", () => {
    expect(validateChoice("2026-12-09", 960, 1140, request({}), config, 0)).toMatchObject({ ok: true });
    expect(validateChoice("2026-12-09", 960, 1140, request({}), config, 2)).toMatchObject({ ok: false });
    expect(validateChoice("2026-12-08", 960, 1140, request({}), config, 0)).toMatchObject({ ok: false });
    expect(validateChoice("2026-12-09", 700, 800, request({}), config, 0)).toMatchObject({ ok: false });
  });
});

describe("delivery quotes", () => {
  const zone: DeliveryZone = { id: "z1", name: "Within town", areas: [], fee: 200_000, minOrder: 500_000, freeDeliveryAbove: 10_000_000, sameDayAllowed: true, extraLeadTimeHours: 0, isActive: true, position: 0, isSample: false, createdAt: now, updatedAt: now };
  const line = (overrides = {}) => ({ id: "l1", name: "Cake", lineTotal: 3_000_000, allowsPickup: true, allowsDelivery: true, excludedZoneIds: [] as string[], ...overrides });

  it("charges the zone fee, waives it above the threshold or with a free-delivery coupon", () => {
    expect(quoteDelivery("DELIVERY", zone, [line()], 3_000_000)).toMatchObject({ fee: 200_000, problems: [] });
    expect(quoteDelivery("DELIVERY", zone, [line()], 10_000_000)).toMatchObject({ fee: 0, freeByThreshold: true });
    expect(quoteDelivery("DELIVERY", zone, [line()], 3_000_000, { freeDeliveryCoupon: true }).fee).toBe(0);
  });

  it("explains every restriction", () => {
    expect(quoteDelivery("DELIVERY", zone, [line()], 100_000).problems[0]?.code).toBe("below_minimum");
    expect(quoteDelivery("DELIVERY", zone, [line({ excludedZoneIds: ["z1"] })], 3_000_000).problems[0]?.code).toBe("zone_excluded");
    expect(quoteDelivery("DELIVERY", zone, [line({ allowsDelivery: false })], 3_000_000).problems[0]?.code).toBe("method_not_allowed");
    expect(quoteDelivery("PICKUP", null, [line({ allowsPickup: false })], 3_000_000).problems[0]?.code).toBe("method_not_allowed");
    expect(quoteDelivery("DELIVERY", null, [line()], 3_000_000).problems[0]?.code).toBe("no_zone");
  });
});
