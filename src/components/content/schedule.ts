import { WEEKDAY_NAMES, formatSlot } from "@/lib/dates";
import type { FulfilmentMethodValue, TimeSlot } from "@/modules/scheduling/types";
import type { HoursSettings } from "@/modules/settings/types";

/** Weekly schedules for the contact and delivery pages, read Monday first. Safe in the browser. */

export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

export type ScheduleRow = {
  /** "Monday to Saturday", or one day's name. */
  label: string;
  /** Time ranges for those days. Empty means closed. */
  times: string[];
};

/** Collapses runs of consecutive days that share the same times into one row. */
export function groupDays(entries: { day: number; times: string[] }[]): ScheduleRow[] {
  const rows: { first: number; last: number; times: string[] }[] = [];
  for (const day of WEEK_ORDER) {
    const times = entries.find((entry) => entry.day === day)?.times ?? [];
    const previous = rows[rows.length - 1];
    if (previous && previous.times.join("|") === times.join("|")) previous.last = day;
    else rows.push({ first: day, last: day, times });
  }
  return rows.map((row) => ({
    label: row.first === row.last ? (WEEKDAY_NAMES[row.first] ?? "") : `${WEEKDAY_NAMES[row.first] ?? ""} to ${WEEKDAY_NAMES[row.last] ?? ""}`,
    times: row.times,
  }));
}

/** Opening hours from the business settings. */
export function openingHoursRows(hours: HoursSettings): ScheduleRow[] {
  return groupDays(hours.days.map((entry) => ({ day: entry.day, times: entry.closed ? [] : [formatSlot(entry.open, entry.close)] })));
}

/**
 * The delivery or pickup windows offered on each weekday. Mirrors the scheduling rules: when staff
 * have configured no windows for a method, opening hours act as one all-day window.
 */
export function windowRows(slots: TimeSlot[], method: FulfilmentMethodValue, hours: HoursSettings): { rows: ScheduleRow[]; fromOpeningHours: boolean } {
  const active = slots.filter((slot) => slot.method === method && slot.isActive);
  if (active.length === 0) return { rows: openingHoursRows(hours), fromOpeningHours: true };
  const entries = WEEK_ORDER.map((day) => ({
    day: day as number,
    times: active
      .filter((slot) => slot.dayOfWeek === day)
      .sort((a, b) => a.start - b.start)
      .map((slot) => formatSlot(slot.start, slot.end)),
  }));
  return { rows: groupDays(entries), fromOpeningHours: false };
}
