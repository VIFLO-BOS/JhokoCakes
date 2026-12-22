import { addDays, compareDateKeys, daysBetween, formatDateKey, instantOf, isDateKey, type DateKey } from "@/lib/dates";

/**
 * Reading list and report settings from the address (ARCHITECTURE §15.3). Isomorphic and pure,
 * so pages and client filter controls agree on what a parameter means.
 */

export type SearchParams = Record<string, string | string[] | undefined>;

/** The first value of a parameter, trimmed; "" when absent. */
export function readParam(params: SearchParams, key: string): string {
  const value = params[key];
  const first = Array.isArray(value) ? value[0] : value;
  return typeof first === "string" ? first.trim().slice(0, 200) : "";
}

/** A parameter that must be one of `allowed`; otherwise undefined. */
export function readEnum<T extends string>(params: SearchParams, key: string, allowed: readonly T[]): T | undefined {
  const value = readParam(params, key);
  return (allowed as readonly string[]).includes(value) ? (value as T) : undefined;
}

export function readPage(params: SearchParams): number {
  const page = Number.parseInt(readParam(params, "page"), 10);
  return Number.isFinite(page) && page > 0 ? Math.min(page, 10_000) : 1;
}

export function readDateKey(params: SearchParams, key: string): DateKey | undefined {
  const value = readParam(params, key);
  return isDateKey(value) ? value : undefined;
}

/** `path` with the given parameters, dropping empty ones. Pass `page` to paginate. */
export function hrefWith(path: string, params: Record<string, string | number | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    if (key === "page" && Number(value) <= 1) continue;
    search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `${path}?${text}` : path;
}

// ─────────────────────────────── Report ranges ───────────────────────────────

export const RANGE_PRESETS = ["today", "7d", "30d", "month", "custom"] as const;
export type RangePreset = (typeof RANGE_PRESETS)[number];

export const RANGE_LABELS: Record<RangePreset, string> = {
  today: "Today",
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  month: "This month",
  custom: "Custom",
};

/** Longest custom range, so a report never scans years of data by accident. */
export const MAX_RANGE_DAYS = 366;

export type ReportRange = {
  preset: RangePreset;
  /** First Lagos calendar day, inclusive. */
  fromKey: DateKey;
  /** Last Lagos calendar day, inclusive. */
  toKey: DateKey;
  /** UTC instant of Lagos midnight at the start of `fromKey`. */
  from: Date;
  /** UTC instant of Lagos midnight after `toKey` (exclusive end). */
  to: Date;
  /** "Last 7 days (26 Nov 2026 to 2 Dec 2026)" */
  label: string;
  days: number;
};

/**
 * The report range named by `range` (and `from`/`to` for custom) in the address, in Lagos days.
 * Anything missing or invalid falls back to the last 7 days.
 */
export function resolveRange(params: SearchParams, today: DateKey): ReportRange {
  const preset = readEnum(params, "range", RANGE_PRESETS) ?? "7d";
  let fromKey: DateKey = addDays(today, -6);
  let toKey: DateKey = today;
  let effective: RangePreset = preset;

  if (preset === "today") fromKey = today;
  else if (preset === "30d") fromKey = addDays(today, -29);
  else if (preset === "month") fromKey = `${today.slice(0, 8)}01`;
  else if (preset === "custom") {
    const from = readDateKey(params, "from");
    const to = readDateKey(params, "to");
    if (from && to && compareDateKeys(from, to) <= 0 && daysBetween(from, to) < MAX_RANGE_DAYS) {
      fromKey = from;
      toKey = to;
    } else {
      effective = "7d";
    }
  }

  const days = daysBetween(fromKey, toKey) + 1;
  const span = fromKey === toKey ? formatDateKey(fromKey, "medium") : `${formatDateKey(fromKey, "medium")} to ${formatDateKey(toKey, "medium")}`;
  return {
    preset: effective,
    fromKey,
    toKey,
    from: instantOf(fromKey, 0),
    to: instantOf(addDays(toKey, 1), 0),
    label: effective === "custom" ? span : `${RANGE_LABELS[effective]} (${span})`,
    days,
  };
}
