import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge must be told that our custom type utilities (text-h2, text-eyebrow…) set a font
 * size, not a colour. Otherwise it treats "text-h2 text-espresso" as two colours and drops the first.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: ["display", "h1", "h2", "h3", "title", "body-lg", "eyebrow", "hero", "section", "panel", "card-title", "card-title-lg", "item-title", "lead", "numeral"] }],
    },
  },
});

/** Merges class names, resolving Tailwind conflicts in favour of the later value. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** "Red Velvet: Celebration Cake!" → "red-velvet-celebration-cake" */
export function slugify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/**
 * Shortens text to at most `max` characters, ending with an ellipsis. The cut falls between words,
 * never inside one, and a comma, colon, "and" or "or" left hanging at the end is dropped. Only a
 * single word too long to fit (a reference, a link) is cut where the limit falls.
 */
export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const room = Math.max(0, max - 1);
  let cut = text.slice(0, room);
  // The limit fell inside a word unless the next character is a space: go back to the last space.
  if (!/\s/.test(text.charAt(room))) {
    const space = cut.search(/\s+\S*$/);
    if (space > 0) cut = cut.slice(0, space);
  }
  // "delivery and…" reads as cut off mid-thought; "delivery…" does not.
  return `${cut.replace(/\s+(?:and|or)$/i, "").replace(/[\s,;:([{&/-]+$/, "")}…`;
}

export function pluralise(count: number, singular: string, plural = `${singular}s`): string {
  return `${count.toLocaleString("en-NG")} ${count === 1 ? singular : plural}`;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Narrowing helper for exhaustive switches. */
export function assertNever(value: never): never {
  throw new Error(`Unexpected value: ${String(value)}`);
}

export function isDefined<T>(value: T | null | undefined): value is T {
  return value !== null && value !== undefined;
}

/** Builds a query string from defined, non-empty values. Returns "" or "?a=1&b=2". */
export function toQuery(params: Record<string, string | number | boolean | null | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined || value === "" || value === false) continue;
    search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

/** Title-cases an enum-like value: "OUT_FOR_DELIVERY" → "Out for delivery". */
export function humanise(value: string): string {
  const text = value.replace(/[_-]+/g, " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}
