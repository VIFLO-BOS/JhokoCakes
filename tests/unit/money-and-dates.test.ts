import { describe, expect, it } from "vitest";
import { addDays, dateKeyAt, dayOfWeek, formatMinutes, formatSlot, instantOf, isDateKey, minutesOfDayAt, parseTimeOfDay } from "@/lib/dates";
import { allocate, formatMoney, parseNaira, percentOf } from "@/lib/money";
import { normalisePhone } from "@/lib/phone";

describe("money", () => {
  it("formats kobo as naira with grouping and only shows kobo when present", () => {
    expect(formatMoney(2_500_000)).toBe("₦25,000");
    expect(formatMoney(125_000_050)).toBe("₦1,250,000.50");
    expect(formatMoney(0)).toBe("₦0");
    expect(formatMoney(-150_000)).toBe("−₦1,500");
  });

  it("parses what staff type into kobo, rejecting anything ambiguous", () => {
    expect(parseNaira("25,000")).toBe(2_500_000);
    expect(parseNaira("₦25000.5")).toBe(2_500_050);
    expect(parseNaira("0.05")).toBe(5);
    expect(parseNaira("25.555")).toBeNull();
    expect(parseNaira("-5")).toBeNull();
    expect(parseNaira("abc")).toBeNull();
  });

  it("rounds percentages half up to the nearest kobo", () => {
    expect(percentOf(1_000, 7.5)).toBe(75);
    expect(percentOf(333, 10)).toBe(33); // 33.3 → 33
    expect(percentOf(335, 10)).toBe(34); // 33.5 → 34
    expect(percentOf(3_400_000, 10)).toBe(340_000);
  });

  it("allocates an amount across weights so the parts always add up exactly", () => {
    const parts = allocate(1_000, [1, 1, 1]);
    expect(parts.reduce((total, value) => total + value, 0)).toBe(1_000);
    expect(parts).toEqual([334, 333, 333]);
    expect(allocate(500, [2_000, 0, 1_000])).toEqual([333, 0, 167]);
    expect(allocate(0, [5, 5])).toEqual([0, 0]);
    expect(allocate(100, [])).toEqual([]);
  });
});

describe("business dates (Africa/Lagos, UTC+1)", () => {
  it("knows the calendar date in Lagos at any instant, including just after midnight", () => {
    // 23:30 UTC on Monday 7 December is 00:30 on Tuesday 8 December in Lagos.
    expect(dateKeyAt(new Date("2026-12-07T23:30:00Z"))).toBe("2026-12-08");
    expect(minutesOfDayAt(new Date("2026-12-07T23:30:00Z"))).toBe(30);
    expect(dateKeyAt(new Date("2026-12-07T22:59:00Z"))).toBe("2026-12-07");
  });

  it("converts a Lagos date and time to the right UTC instant", () => {
    expect(instantOf("2026-12-24", 9 * 60).toISOString()).toBe("2026-12-24T08:00:00.000Z");
    expect(instantOf("2026-12-24", 0).toISOString()).toBe("2026-12-23T23:00:00.000Z");
  });

  it("does calendar arithmetic and validation", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(dayOfWeek("2026-12-07")).toBe(1); // Monday
    expect(isDateKey("2026-02-29")).toBe(false);
    expect(isDateKey("2026-12-24")).toBe(true);
  });

  it("formats and parses times of day", () => {
    expect(formatMinutes(0)).toBe("12:00 AM");
    expect(formatMinutes(12 * 60 + 30)).toBe("12:30 PM");
    expect(formatSlot(9 * 60, 12 * 60)).toBe("9:00 AM to 12:00 PM");
    expect(parseTimeOfDay("09:30")).toBe(570);
    expect(parseTimeOfDay("24:00")).toBeNull();
  });
});

describe("phone numbers", () => {
  it("normalises the common Nigerian ways of writing a number", () => {
    expect(normalisePhone("0803 123 4567")).toBe("+2348031234567");
    expect(normalisePhone("+234 803 123 4567")).toBe("+2348031234567");
    expect(normalisePhone("803-123-4567")).toBe("+2348031234567");
    expect(normalisePhone("12345")).toBeNull();
    expect(normalisePhone("")).toBeNull();
  });
});
