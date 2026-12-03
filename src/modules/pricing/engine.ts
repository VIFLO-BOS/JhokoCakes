import { MAX_AMOUNT_KOBO, allocate, formatMoney, percentOf } from "@/lib/money";
import type { OptionGroup, Product, Variant } from "@/modules/catalog/types";
import type { LineIssueCode, PricedSelection, Selection } from "@/modules/cart/types";
import type { TaxSettings } from "@/modules/settings/types";

/**
 * The pricing engine (ARCHITECTURE §9.2): pure functions, no database, no network.
 *
 * The server runs these when a cart is read, changed, and again at checkout; those results are
 * the only ones ever charged. The product page runs the same functions in the browser purely to
 * preview the price as options are picked.
 *
 * Every price adjustment is per unit, so a line total is always unit price × quantity.
 */

export type LineError = { code: LineIssueCode; message: string; groupId?: string };

export type PricedLine = {
  variant: Variant;
  quantity: number;
  unitBasePrice: number;
  unitOptionsTotal: number;
  unitPrice: number;
  lineTotal: number;
  selections: PricedSelection[];
};

export type LineResult = { ok: true; line: PricedLine } | { ok: false; error: LineError; partial: PricedLine | null };

export type PriceContext = {
  /** Business calendar date "YYYY-MM-DD", for seasonal availability. */
  today: string;
  /** When false, stock is not checked (used for previews before a quantity is committed). Default true. */
  checkStock?: boolean;
};

const DEFAULT_TEXT_LENGTH = 120;
const DEFAULT_IMAGE_MAX = 3;
const HARD_IMAGE_MAX = 5;

/** Option groups that apply to the chosen variant. */
export function applicableGroups(product: Pick<Product, "optionGroups">, variantId: string): OptionGroup[] {
  return product.optionGroups.filter((group) => group.appliesToVariantIds.length === 0 || group.appliesToVariantIds.includes(variantId));
}

/** Fewest and most choices a choice-based group accepts. */
export function choiceBounds(group: OptionGroup): { min: number; max: number } {
  const active = group.choices.filter((choice) => choice.isActive).length;
  if (group.kind === "single") return { min: group.required ? 1 : 0, max: 1 };
  const min = Math.max(group.required ? 1 : 0, group.min ?? 0);
  const fallbackMax = group.kind === "colour" ? 1 : active;
  const max = Math.max(min, Math.min(active, group.max ?? fallbackMax));
  return { min, max };
}

function choiceDelta(variantPrice: number, choice: OptionGroup["choices"][number]): number {
  return choice.priceMode === "percent" ? percentOf(variantPrice, choice.priceDelta) : choice.priceDelta;
}

type GroupOutcome = { ok: true; priced: PricedSelection | null } | { ok: false; error: LineError };

function priceGroup(group: OptionGroup, selection: Selection | undefined, variantPrice: number): GroupOutcome {
  const base = { groupId: group.id, groupKey: group.key, groupLabel: group.label, kind: group.kind };
  const problem = (message: string): GroupOutcome => ({ ok: false, error: { code: "option_invalid", message, groupId: group.id } });

  if (group.kind === "single" || group.kind === "multi" || group.kind === "colour") {
    const chosenIds = [...new Set(selection?.choiceIds ?? [])];
    const chosen = chosenIds.map((id) => group.choices.find((choice) => choice.id === id));
    if (chosen.some((choice) => !choice || !choice.isActive)) {
      return problem(`A choice you made for “${group.label}” is no longer available. Please choose again.`);
    }
    const { min, max } = choiceBounds(group);
    if (chosen.length < min) {
      return problem(min === 1 ? `Please choose ${group.kind === "colour" ? "a colour for" : "an option for"} “${group.label}”.` : `Please choose at least ${min} for “${group.label}”.`);
    }
    if (chosen.length > max) {
      return problem(max === 1 ? `Choose only one option for “${group.label}”.` : `Choose up to ${max} for “${group.label}”.`);
    }
    if (chosen.length === 0) return { ok: true, priced: null };
    const choices = chosen as OptionGroup["choices"];
    const labels = choices.map((choice) => choice.label);
    return {
      ok: true,
      priced: { ...base, display: labels.join(", "), choiceLabels: labels, priceDelta: choices.reduce((total, choice) => total + choiceDelta(variantPrice, choice), 0) },
    };
  }

  if (group.kind === "text") {
    const text = (selection?.text ?? "").trim();
    const limit = group.maxLength ?? DEFAULT_TEXT_LENGTH;
    if (!text) return group.required ? problem(`Please fill in “${group.label}”.`) : { ok: true, priced: null };
    if ([...text].length > limit) return problem(`“${group.label}” can be at most ${limit} characters.`);
    return { ok: true, priced: { ...base, display: text, choiceLabels: [], text, priceDelta: group.priceDelta } };
  }

  if (group.kind === "number") {
    const value = selection?.number;
    if (value === undefined || value === null) return group.required ? problem(`Please enter a number for “${group.label}”.`) : { ok: true, priced: null };
    const min = group.min ?? 0;
    const max = group.max ?? 100000;
    if (!Number.isInteger(value) || value < min || value > max) return problem(`“${group.label}” must be between ${min} and ${max}.`);
    return { ok: true, priced: { ...base, display: String(value), choiceLabels: [], number: value, priceDelta: group.priceDelta } };
  }

  // image
  const assets = selection?.assets ?? [];
  const max = Math.min(HARD_IMAGE_MAX, group.max ?? DEFAULT_IMAGE_MAX);
  const min = group.required ? Math.max(1, group.min ?? 1) : 0;
  if (assets.length < min) return problem(`Please add ${min === 1 ? "an image" : `at least ${min} images`} for “${group.label}”.`);
  if (assets.length > max) return problem(`You can add up to ${max} images for “${group.label}”.`);
  if (assets.length === 0) return { ok: true, priced: null };
  return {
    ok: true,
    priced: { ...base, display: `${assets.length} image${assets.length === 1 ? "" : "s"}`, choiceLabels: [], assets, priceDelta: group.priceDelta },
  };
}

/**
 * Validates one configured product and prices it.
 * On failure `partial` still carries a best-effort price so the cart can show the line with its problem.
 */
export function priceLine(product: Product, variantId: string, selections: Selection[], quantity: number, context: PriceContext): LineResult {
  const fail = (code: LineIssueCode, message: string, partial: PricedLine | null = null, groupId?: string): LineResult => ({ ok: false, error: { code, message, groupId }, partial });

  if (product.status !== "published") return fail("product_unavailable", "This product is no longer available.");
  if (product.quoteOnly) return fail("quote_only", "This item is made to a quotation. Please send us a custom order request.");
  const { availability } = product;
  if (availability.mode === "unavailable") return fail("product_unavailable", "This product is not available at the moment.");
  if (availability.availableFrom && context.today < availability.availableFrom) return fail("product_unavailable", "This product is not yet in season.");
  if (availability.availableUntil && context.today > availability.availableUntil) return fail("product_unavailable", "This product is out of season.");

  const variant = product.variants.find((candidate) => candidate.id === variantId);
  if (!variant || !variant.isActive) return fail("variant_unavailable", "The size or pack you chose is no longer offered. Please choose another.");

  // Price the options first so a partial price exists for every later failure.
  const groups = applicableGroups(product, variant.id);
  const knownGroupIds = new Set(groups.map((group) => group.id));
  const priced: PricedSelection[] = [];
  let optionError: LineError | null = null;

  for (const group of groups) {
    const outcome = priceGroup(group, selections.find((selection) => selection.groupId === group.id), variant.price);
    if (!outcome.ok) {
      optionError ??= outcome.error;
      continue;
    }
    if (outcome.priced) priced.push(outcome.priced);
  }
  // A selection for an option that no longer exists: the customer chose something we no longer offer.
  const orphan = selections.find((selection) => !knownGroupIds.has(selection.groupId) && ((selection.choiceIds?.length ?? 0) > 0 || selection.text?.trim() || selection.number !== undefined || (selection.assets?.length ?? 0) > 0));
  if (orphan && !optionError) {
    optionError = { code: "option_invalid", message: "An option you chose is no longer offered for this product. Please review your choices.", groupId: orphan.groupId };
  }

  const unitOptionsTotal = priced.reduce((total, selection) => total + selection.priceDelta, 0);
  const unitPrice = variant.price + unitOptionsTotal;
  const safeQuantity = Number.isInteger(quantity) && quantity > 0 ? quantity : 1;
  const partial: PricedLine = {
    variant,
    quantity: safeQuantity,
    unitBasePrice: variant.price,
    unitOptionsTotal,
    unitPrice,
    lineTotal: unitPrice * safeQuantity,
    selections: priced,
  };

  if (optionError) return { ok: false, error: optionError, partial };

  const { minQty, maxQty, qtyStep } = availability;
  if (!Number.isInteger(quantity) || quantity < minQty) {
    return fail("quantity_invalid", minQty > 1 ? `The minimum order for this item is ${minQty}.` : "Enter a quantity of at least 1.", partial);
  }
  if (quantity > maxQty) return fail("quantity_invalid", `You can order up to ${maxQty} of this item at a time. For more, please contact us.`, partial);
  if ((quantity - minQty) % qtyStep !== 0) return fail("quantity_invalid", `This item is sold in steps of ${qtyStep}, starting from ${minQty}.`, partial);

  if (availability.mode === "stocked" && context.checkStock !== false && variant.stock < quantity) {
    return fail("out_of_stock", variant.stock <= 0 ? "This item is sold out." : `Only ${variant.stock} left in stock.`, partial);
  }

  if (partial.lineTotal > MAX_AMOUNT_KOBO) return fail("quantity_invalid", "This quantity is too large to order online. Please contact us.", partial);

  return { ok: true, line: partial };
}

// ─────────────────────────────── Discounts ───────────────────────────────

export type DiscountRule = {
  type: "PERCENT" | "FIXED" | "FREE_DELIVERY";
  /** Percent: whole percentage points. Fixed: kobo. */
  value: number;
  maxDiscount: number | null;
};

/** The discount a coupon gives on the part of the cart it applies to. Never more than that amount. */
export function discountFor(rule: DiscountRule, eligibleSubtotal: number): number {
  if (eligibleSubtotal <= 0 || rule.type === "FREE_DELIVERY") return 0;
  const raw = rule.type === "PERCENT" ? percentOf(eligibleSubtotal, rule.value) : rule.value;
  const capped = rule.maxDiscount !== null ? Math.min(raw, rule.maxDiscount) : raw;
  return Math.max(0, Math.min(capped, eligibleSubtotal));
}

// ─────────────────────────────── Totals ───────────────────────────────

export type TotalsInput = {
  /** Line totals of purchasable lines, in order. */
  lineTotals: number[];
  /** Which of those lines the discount applies to. Same length as lineTotals. */
  discountEligible: boolean[];
  discount: number;
  /** Null when fulfilment has not been chosen yet. */
  deliveryFee: number | null;
  tax: TaxSettings;
};

export type Totals = {
  subtotal: number;
  discountTotal: number;
  deliveryFee: number | null;
  /** Tax added on top (exclusive mode). */
  taxTotal: number;
  /** Tax already contained in prices (inclusive mode), for information. */
  taxIncluded: number;
  taxLabel: string | null;
  total: number;
  /** The discount spread across lines; adds up exactly to discountTotal. */
  lineDiscounts: number[];
};

/**
 * Order of calculation (ARCHITECTURE §9.2):
 * subtotal → discount on items → delivery → tax on the discounted items → total.
 * Delivery is not taxed and is only discounted by a free-delivery coupon (handled by the caller).
 */
export function computeTotals(input: TotalsInput): Totals {
  const subtotal = input.lineTotals.reduce((total, value) => total + value, 0);
  const eligibleWeights = input.lineTotals.map((value, index) => (input.discountEligible[index] ? value : 0));
  const eligibleSubtotal = eligibleWeights.reduce((total, value) => total + value, 0);
  const discountTotal = Math.max(0, Math.min(input.discount, eligibleSubtotal));
  const lineDiscounts = allocate(discountTotal, eligibleWeights);

  const taxable = subtotal - discountTotal;
  let taxTotal = 0;
  let taxIncluded = 0;
  let taxLabel: string | null = null;
  if (input.tax.mode === "exclusive" && input.tax.ratePercent > 0) {
    taxTotal = percentOf(taxable, input.tax.ratePercent);
    taxLabel = `${input.tax.label} (${input.tax.ratePercent}%)`;
  } else if (input.tax.mode === "inclusive" && input.tax.ratePercent > 0) {
    // Portion of a tax-inclusive amount that is tax: amount × rate / (100 + rate), rounded half-up.
    taxIncluded = Math.floor((taxable * input.tax.ratePercent * 100 + (100 + input.tax.ratePercent) * 50) / ((100 + input.tax.ratePercent) * 100));
    taxLabel = `Includes ${input.tax.label} (${input.tax.ratePercent}%)`;
  }

  const total = taxable + (input.deliveryFee ?? 0) + taxTotal;
  return { subtotal, discountTotal, deliveryFee: input.deliveryFee, taxTotal, taxIncluded, taxLabel, total, lineDiscounts };
}

/** "From ₦25,000" when variants differ in price, otherwise the single price. */
export function priceLabel(minPrice: number, maxPrice: number): string {
  return maxPrice > minPrice ? `From ${formatMoney(minPrice)}` : formatMoney(minPrice);
}

/** Selections in a stable order and shape, so two identical configurations compare equal. */
export function canonicalSelections(selections: Selection[]): string {
  const cleaned = selections
    .map((selection) => ({
      g: selection.groupId,
      c: [...(selection.choiceIds ?? [])].sort(),
      t: (selection.text ?? "").trim(),
      n: selection.number ?? null,
      a: (selection.assets ?? []).map((asset) => asset.publicId).sort(),
    }))
    .filter((selection) => selection.c.length > 0 || selection.t !== "" || selection.n !== null || selection.a.length > 0)
    .sort((a, b) => a.g.localeCompare(b.g));
  return JSON.stringify(cleaned);
}

/** The selections a product starts with: each group's default choices. */
export function defaultSelections(product: Pick<Product, "optionGroups">, variantId: string): Selection[] {
  return applicableGroups(product, variantId)
    .filter((group) => group.kind === "single" || group.kind === "multi" || group.kind === "colour")
    .map((group) => {
      const { max } = choiceBounds(group);
      const defaults = group.choices.filter((choice) => choice.isActive && choice.isDefault).slice(0, max);
      return { groupId: group.id, choiceIds: defaults.map((choice) => choice.id) };
    })
    .filter((selection) => selection.choiceIds.length > 0);
}
