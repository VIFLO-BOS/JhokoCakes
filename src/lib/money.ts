/**
 * Money is always an integer number of kobo (₦1 = 100 kobo).
 * Nothing in the system does arithmetic on naira as a floating-point number.
 */

export const CURRENCY = "NGN";
export const NAIRA = "₦";

/** Largest amount a single order or line may carry: ₦20,000,000. Fits a 32-bit integer column. */
export const MAX_AMOUNT_KOBO = 2_000_000_000;

export function isAmount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= MAX_AMOUNT_KOBO;
}

/** ₦25,000 — or ₦25,000.50 when there are kobo. Always uses the same separators regardless of locale. */
export function formatMoney(kobo: number, options: { showZeroKobo?: boolean } = {}): string {
  const negative = kobo < 0;
  const absolute = Math.abs(Math.trunc(kobo));
  const naira = Math.floor(absolute / 100);
  const remainder = absolute % 100;
  const whole = naira.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const fraction = remainder > 0 || options.showZeroKobo ? `.${remainder.toString().padStart(2, "0")}` : "";
  return `${negative ? "−" : ""}${NAIRA}${whole}${fraction}`;
}

/** Parses "25,000", "25000.50" or "₦25,000" typed by staff into kobo. Returns null when it is not a valid amount. */
export function parseNaira(input: string | number): number | null {
  const text = String(input).replace(/[₦,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const [whole = "0", fraction = ""] = text.split(".");
  const kobo = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return isAmount(kobo) ? kobo : null;
}

/** Kobo as a plain naira number for inputs, e.g. 2500050 → "25000.50". */
export function koboToNairaInput(kobo: number): string {
  const naira = Math.floor(kobo / 100);
  const remainder = kobo % 100;
  return remainder === 0 ? String(naira) : `${naira}.${remainder.toString().padStart(2, "0")}`;
}

/** A percentage of an amount, rounded half-up to the nearest kobo. `percent` may have decimals (7.5). */
export function percentOf(amount: number, percent: number): number {
  return Math.floor((amount * percent * 100 + 5000) / 10000);
}

/**
 * Splits `total` across `weights` so the parts add up exactly to `total` (largest-remainder method).
 * Used to spread a discount across order lines, which partial refunds depend on.
 */
export function allocate(total: number, weights: number[]): number[] {
  const sum = weights.reduce((accumulator, weight) => accumulator + weight, 0);
  if (weights.length === 0) return [];
  if (sum <= 0 || total === 0) return weights.map(() => 0);
  const exact = weights.map((weight) => (total * weight) / sum);
  const floors = exact.map((value) => Math.floor(value));
  let remaining = total - floors.reduce((accumulator, value) => accumulator + value, 0);
  const order = exact
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((a, b) => b.fraction - a.fraction || a.index - b.index);
  for (const { index } of order) {
    if (remaining <= 0) break;
    floors[index] = (floors[index] ?? 0) + 1;
    remaining -= 1;
  }
  return floors;
}

export function sum(values: number[]): number {
  return values.reduce((accumulator, value) => accumulator + value, 0);
}
