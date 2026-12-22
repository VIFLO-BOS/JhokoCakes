import { formatDateKey, type DateKey } from "@/lib/dates";
import { pluralise } from "@/lib/utils";
import type { Product, Variant } from "@/modules/catalog/types";

/**
 * Wording for a product's availability and its sizes. Pure functions, used on the server
 * for the first render and again in the browser once live stock has arrived.
 */

export type AvailabilityTone = "success" | "warning" | "danger" | "neutral";

export type AvailabilityStatus = {
  label: string;
  tone: AvailabilityTone;
  /** False when this variant cannot be added to the cart at all right now. */
  purchasable: boolean;
  /** Units left, for stocked products. Null when stock is not tracked. */
  stock: number | null;
};

/** "Needs 2 days' notice", "Needs 6 hours' notice". Whole days once the notice reaches a day. */
export function noticeText(leadTimeHours: number): string {
  if (leadTimeHours <= 0) return "Made to order";
  if (leadTimeHours < 24) return `Needs ${leadTimeHours} ${leadTimeHours === 1 ? "hour's" : "hours'"} notice`;
  const days = Math.ceil(leadTimeHours / 24);
  return `Needs ${days} ${days === 1 ? "day's" : "days'"} notice`;
}

/** Units of one variant left right now: the live figure when we have it, otherwise the page's. */
export function stockFor(variant: Pick<Variant, "id" | "stock">, liveStock: Record<string, number> | null | undefined): number {
  return liveStock?.[variant.id] ?? variant.stock;
}

/** The one-line availability message shown under the price. */
export function availabilityStatus(
  product: Pick<Product, "availability" | "quoteOnly">,
  variant: Pick<Variant, "id" | "stock"> | null,
  today: DateKey,
  liveStock?: Record<string, number> | null,
): AvailabilityStatus {
  const { availability } = product;
  if (availability.mode === "unavailable" || !variant) return { label: "Currently unavailable", tone: "danger", purchasable: false, stock: null };
  if (availability.availableFrom && today < availability.availableFrom) {
    return { label: `Out of season. Back on ${formatDateKey(availability.availableFrom, "medium")}`, tone: "neutral", purchasable: false, stock: null };
  }
  if (availability.availableUntil && today > availability.availableUntil) return { label: "Out of season", tone: "neutral", purchasable: false, stock: null };

  if (availability.mode === "stocked") {
    const stock = stockFor(variant, liveStock);
    if (stock <= 0) return { label: "Sold out", tone: "danger", purchasable: false, stock };
    if (stock <= availability.lowStockThreshold) return { label: `Only ${stock} left`, tone: "warning", purchasable: true, stock };
    return { label: "In stock", tone: "success", purchasable: true, stock };
  }

  if (availability.sameDayEligible) return { label: "Ready the same day when ordered early", tone: "success", purchasable: true, stock: null };
  return { label: noticeText(availability.leadTimeHours), tone: "neutral", purchasable: true, stock: null };
}

/** "Serves 20 · 2 tiers", "500 ml", "Pack of 6 · 50 pieces". Empty when the variant records nothing. */
export function variantFacts(variant: Pick<Variant, "label" | "attributes">): string {
  const { sizeInches, servings, tiers, pieces, trayCount, guests, volumeMl, packSize } = variant.attributes;
  const label = variant.label.toLowerCase();
  const facts: string[] = [];
  // Skip a fact the label already states ("8 inch", "500 ml").
  if (sizeInches !== undefined && !label.includes("inch") && !label.includes('"')) facts.push(`${sizeInches} inch`);
  if (servings !== undefined) facts.push(`Serves ${servings.toLocaleString("en-NG")}`);
  if (guests !== undefined) facts.push(`For ${pluralise(guests, "guest")}`);
  if (tiers !== undefined) facts.push(pluralise(tiers, "tier"));
  if (packSize !== undefined && !label.includes("pack of")) facts.push(`Pack of ${packSize.toLocaleString("en-NG")}`);
  if (pieces !== undefined && !label.includes("piece")) facts.push(pluralise(pieces, "piece"));
  if (trayCount !== undefined && !label.includes("tray")) facts.push(pluralise(trayCount, "tray"));
  if (volumeMl !== undefined) {
    const litres = volumeMl / 1000;
    const text = volumeMl >= 1000 ? `${litres.toLocaleString("en-NG", { maximumFractionDigits: 2 })} ${litres === 1 ? "litre" : "litres"}` : `${volumeMl} ml`;
    // "1 litre bottle" and "500 ml bottle" already say it.
    const squeezed = label.replace(/\s+/g, "");
    if (!squeezed.includes(`${volumeMl}ml`) && !squeezed.includes(text.replace(/\s+/g, ""))) facts.push(text);
  }
  return facts.join(" · ");
}
