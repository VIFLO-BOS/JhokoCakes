import { describe, expect, it } from "vitest";
import { fromTimeInputValue, toTimeInputValue } from "@/components/forms/time-input-value";

describe("time input values", () => {
  it("shows minutes from midnight as HH:MM", () => {
    expect(toTimeInputValue(0)).toBe("00:00");
    expect(toTimeInputValue(570)).toBe("09:30");
    expect(toTimeInputValue(1439)).toBe("23:59");
  });

  it("shows the midnight that ends the day as its last minute for a start time", () => {
    expect(toTimeInputValue(1440)).toBe("23:59");
    expect(toTimeInputValue(-5)).toBe("00:00");
  });

  it("shows the midnight that ends the day as 00:00 for an end time", () => {
    expect(toTimeInputValue(1440, true)).toBe("00:00");
    expect(toTimeInputValue(1080, true)).toBe("18:00");
    expect(toTimeInputValue(1439, true)).toBe("23:59");
  });

  it("reads 00:00 as the start of the day, or as its end for an end time", () => {
    expect(fromTimeInputValue("00:00")).toBe(0);
    expect(fromTimeInputValue("00:00", true)).toBe(1440);
    expect(fromTimeInputValue("00:30", true)).toBe(30);
    expect(fromTimeInputValue("18:00", true)).toBe(1080);
    expect(fromTimeInputValue("23:59", true)).toBe(1439);
  });

  it("round-trips every end time, including midnight", () => {
    for (const minutes of [1, 60, 570, 1080, 1439, 1440]) {
      expect(fromTimeInputValue(toTimeInputValue(minutes, true), true)).toBe(minutes);
    }
  });

  it("ignores empty or incomplete text", () => {
    expect(fromTimeInputValue("")).toBeNull();
    expect(fromTimeInputValue("24:00", true)).toBeNull();
    expect(fromTimeInputValue("9:7")).toBeNull();
  });
});
