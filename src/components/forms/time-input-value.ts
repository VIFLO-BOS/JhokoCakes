import { minutesToTimeInput, parseTimeOfDay } from "@/lib/dates";

/**
 * Converting between minutes from midnight and the "HH:MM" text of an `<input type="time">`.
 *
 * Settings and scheduling hold the end of a period (a closing time, the end of a delivery window)
 * as 1 to 1440 minutes, where 1440 is the midnight that ends the day. A time input cannot show
 * 24:00, so for an end time it shows that midnight as 00:00, and 00:00 entered there means 1440:
 * an end can never be the midnight that starts the day.
 */

const DAY = 24 * 60;
const LAST_MINUTE = DAY - 1;

/** The input's text for `minutes`. Without `endOfDay`, the end of the day is shown as its last minute. */
export function toTimeInputValue(minutes: number, endOfDay = false): string {
  if (endOfDay && minutes >= DAY) return "00:00";
  return minutesToTimeInput(Math.min(Math.max(minutes, 0), LAST_MINUTE));
}

/** Minutes for the input's text, or null while it is empty or incomplete. */
export function fromTimeInputValue(text: string, endOfDay = false): number | null {
  const minutes = parseTimeOfDay(text);
  if (minutes === null) return null;
  return endOfDay && minutes === 0 ? DAY : minutes;
}
