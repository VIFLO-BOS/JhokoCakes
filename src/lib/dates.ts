/**
 * Date helpers for the business time zone.
 *
 * The bakery operates on Lagos time (UTC+1, no daylight saving). An order "for Saturday"
 * means Saturday in Lagos wherever the server runs, so calendar dates are handled as
 * "YYYY-MM-DD" strings and converted to instants only at the edges.
 */

export const BUSINESS_TIME_ZONE = "Africa/Lagos";
/** Lagos is a fixed offset from UTC all year. */
const OFFSET_MINUTES = 60;
const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 86_400_000;

/** "2026-12-24" */
export type DateKey = string;

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

export function isDateKey(value: unknown): value is DateKey {
  if (typeof value !== "string" || !DATE_KEY.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number) as [number, number, number];
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** The business-local wall clock for an instant, expressed as a Date whose UTC fields hold local values. */
function shifted(instant: Date): Date {
  return new Date(instant.getTime() + OFFSET_MINUTES * MS_PER_MINUTE);
}

/** The calendar date in Lagos at a given instant. */
export function dateKeyAt(instant: Date): DateKey {
  return shifted(instant).toISOString().slice(0, 10);
}

/** Minutes since local midnight in Lagos at a given instant. */
export function minutesOfDayAt(instant: Date): number {
  const local = shifted(instant);
  return local.getUTCHours() * 60 + local.getUTCMinutes();
}

/** The UTC instant of a Lagos calendar date at a number of minutes past local midnight. */
export function instantOf(dateKey: DateKey, minutesFromMidnight = 0): Date {
  const [year, month, day] = dateKey.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(year, month - 1, day) + (minutesFromMidnight - OFFSET_MINUTES) * MS_PER_MINUTE);
}

/** A Date at UTC midnight for a calendar date: the form PostgreSQL DATE columns expect. */
export function dateKeyToDbDate(dateKey: DateKey): Date {
  const [year, month, day] = dateKey.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(year, month - 1, day));
}

/** Reads a PostgreSQL DATE column (returned as UTC midnight) back into a calendar date. */
export function dbDateToDateKey(date: Date): DateKey {
  return date.toISOString().slice(0, 10);
}

export function addDays(dateKey: DateKey, days: number): DateKey {
  return new Date(dateKeyToDbDate(dateKey).getTime() + days * MS_PER_DAY).toISOString().slice(0, 10);
}

/** 0 = Sunday … 6 = Saturday. */
export function dayOfWeek(dateKey: DateKey): number {
  return dateKeyToDbDate(dateKey).getUTCDay();
}

export function compareDateKeys(a: DateKey, b: DateKey): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function daysBetween(from: DateKey, to: DateKey): number {
  return Math.round((dateKeyToDbDate(to).getTime() - dateKeyToDbDate(from).getTime()) / MS_PER_DAY);
}

/** 540 → "9:00 AM" */
export function formatMinutes(minutes: number): string {
  const hours24 = Math.floor(minutes / 60) % 24;
  const mins = minutes % 60;
  const suffix = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${mins.toString().padStart(2, "0")} ${suffix}`;
}

/** "9:00 AM – 12:00 PM" */
export function formatSlot(start: number, end: number): string {
  return `${formatMinutes(start)} – ${formatMinutes(end)}`;
}

/** "09:30" → 570. Returns null when the text is not a valid 24-hour time. */
export function parseTimeOfDay(text: string): number | null {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(text.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

/** 570 → "09:30", for time inputs. */
export function minutesToTimeInput(minutes: number): string {
  return `${Math.floor(minutes / 60).toString().padStart(2, "0")}:${(minutes % 60).toString().padStart(2, "0")}`;
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] as const;

export const WEEKDAY_NAMES = WEEKDAYS;

/** "Saturday, 24 December 2026" — or "Sat, 24 Dec" when short. */
export function formatDateKey(dateKey: DateKey, style: "long" | "short" | "medium" = "long"): string {
  const date = dateKeyToDbDate(dateKey);
  const weekday = WEEKDAYS[date.getUTCDay()] ?? "";
  const month = MONTHS[date.getUTCMonth()] ?? "";
  const day = date.getUTCDate();
  if (style === "short") return `${weekday.slice(0, 3)}, ${day} ${month.slice(0, 3)}`;
  if (style === "medium") return `${day} ${month.slice(0, 3)} ${date.getUTCFullYear()}`;
  return `${weekday}, ${day} ${month} ${date.getUTCFullYear()}`;
}

/** An instant shown in Lagos time: "24 Dec 2026, 3:45 PM". */
export function formatInstant(instant: Date | string, style: "datetime" | "date" | "time" = "datetime"): string {
  const date = typeof instant === "string" ? new Date(instant) : instant;
  const key = dateKeyAt(date);
  const time = formatMinutes(minutesOfDayAt(date));
  if (style === "date") return formatDateKey(key, "medium");
  if (style === "time") return time;
  return `${formatDateKey(key, "medium")}, ${time}`;
}

/** "3 minutes ago", "in 2 days" — coarse, for timelines and lists. */
export function formatRelative(instant: Date | string, now: Date = new Date()): string {
  const date = typeof instant === "string" ? new Date(instant) : instant;
  const diffMs = date.getTime() - now.getTime();
  const past = diffMs < 0;
  const minutes = Math.round(Math.abs(diffMs) / MS_PER_MINUTE);
  const phrase = (count: number, unit: string) => {
    const label = `${count} ${unit}${count === 1 ? "" : "s"}`;
    return past ? `${label} ago` : `in ${label}`;
  };
  if (minutes < 1) return "just now";
  if (minutes < 60) return phrase(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (hours < 24) return phrase(hours, "hour");
  const days = Math.round(hours / 24);
  if (days < 30) return phrase(days, "day");
  return formatInstant(date, "date");
}
