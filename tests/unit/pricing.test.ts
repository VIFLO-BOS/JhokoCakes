import { describe, expect, it } from "vitest";
import { canonicalSelections, computeTotals, defaultSelections, discountFor, priceLine } from "@/modules/pricing/engine";
import { DEFAULT_SETTINGS } from "@/modules/settings/types";
import { choice, group, product, variant } from "../support/fixtures";

const today = "2026-12-07";
const ctx = { today };

const cake = product({
  optionGroups: [
    group({ id: "flavour", kind: "single", required: true, choices: [choice("vanilla", 0, { isDefault: true }), choice("red-velvet", 150_000)] }),
    group({ id: "extras", kind: "multi", max: 2, choices: [choice("candles", 100_000), choice("topper", 350_000), choice("sparkler", 150_000)] }),
    group({ id: "finish", kind: "single", choices: [choice("buttercream"), choice("gold-leaf", 10, { priceMode: "percent" })] }),
    group({ id: "message", kind: "text", maxLength: 10, priceDelta: 50_000 }),
    group({ id: "tiers-only", kind: "single", appliesToVariantIds: ["v-10in"], required: true, choices: [choice("stacked", 500_000)] }),
  ],
});

describe("priceLine", () => {
  it("adds flat and percentage option prices to the variant price, per unit", () => {
    const result = priceLine(
      cake,
      "v-8in",
      [
        { groupId: "flavour", choiceIds: ["red-velvet"] },
        { groupId: "extras", choiceIds: ["candles", "topper"] },
        { groupId: "finish", choiceIds: ["gold-leaf"] },
        { groupId: "message", text: "Happy 30th" },
      ],
      2,
      ctx,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // 34,000 + 1,500 + 1,000 + 3,500 + 10% of 34,000 + 500
    expect(result.line.unitOptionsTotal).toBe(150_000 + 100_000 + 350_000 + 340_000 + 50_000);
    expect(result.line.unitPrice).toBe(3_400_000 + 990_000);
    expect(result.line.lineTotal).toBe((3_400_000 + 990_000) * 2);
  });

  it("requires required choices and names the group that is missing", () => {
    const result = priceLine(cake, "v-8in", [], 1, ctx);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.code).toBe("option_invalid");
    expect(result.error.groupId).toBe("flavour");
    // A best-effort price is still available so the cart can show the line with its problem.
    expect(result.partial?.unitBasePrice).toBe(3_400_000);
  });

  it("applies variant-specific groups only to their variants", () => {
    const small = priceLine(cake, "v-8in", [{ groupId: "flavour", choiceIds: ["vanilla"] }], 1, ctx);
    expect(small.ok).toBe(true);
    const large = priceLine(cake, "v-10in", [{ groupId: "flavour", choiceIds: ["vanilla"] }], 1, ctx);
    expect(large.ok).toBe(false);
    if (!large.ok) expect(large.error.groupId).toBe("tiers-only");
  });

  it("rejects too many choices, unknown choices, long text and options that no longer exist", () => {
    const tooMany = priceLine(cake, "v-8in", [{ groupId: "flavour", choiceIds: ["vanilla"] }, { groupId: "extras", choiceIds: ["candles", "topper", "sparkler"] }], 1, ctx);
    expect(tooMany.ok).toBe(false);
    const unknown = priceLine(cake, "v-8in", [{ groupId: "flavour", choiceIds: ["chocolate"] }], 1, ctx);
    expect(unknown.ok).toBe(false);
    const long = priceLine(cake, "v-8in", [{ groupId: "flavour", choiceIds: ["vanilla"] }, { groupId: "message", text: "Happy birthday Ada" }], 1, ctx);
    expect(long.ok).toBe(false);
    const orphan = priceLine(cake, "v-8in", [{ groupId: "flavour", choiceIds: ["vanilla"] }, { groupId: "removed-group", choiceIds: ["x"] }], 1, ctx);
    expect(orphan.ok).toBe(false);
  });

  it("enforces product availability, variants and quantity rules", () => {
    const base = [{ groupId: "flavour", choiceIds: ["vanilla"] }];
    expect(priceLine({ ...cake, status: "archived" }, "v-8in", base, 1, ctx)).toMatchObject({ ok: false, error: { code: "product_unavailable" } });
    expect(priceLine({ ...cake, quoteOnly: true }, "v-8in", base, 1, ctx)).toMatchObject({ ok: false, error: { code: "quote_only" } });
    expect(priceLine(cake, "v-missing", base, 1, ctx)).toMatchObject({ ok: false, error: { code: "variant_unavailable" } });
    expect(priceLine(cake, "v-8in", base, 11, ctx)).toMatchObject({ ok: false, error: { code: "quantity_invalid" } });
    expect(priceLine(cake, "v-8in", base, 0, ctx)).toMatchObject({ ok: false, error: { code: "quantity_invalid" } });
    const seasonal = { ...cake, availability: { ...cake.availability, availableUntil: "2026-12-01" } };
    expect(priceLine(seasonal, "v-8in", base, 1, ctx)).toMatchObject({ ok: false, error: { code: "product_unavailable" } });
    const stepped = { ...cake, availability: { ...cake.availability, minQty: 2, qtyStep: 2 } };
    expect(priceLine(stepped, "v-8in", base, 3, ctx).ok).toBe(false);
    expect(priceLine(stepped, "v-8in", base, 4, ctx).ok).toBe(true);
  });

  it("checks stock for stocked products", () => {
    const drink = product({ type: "drink", variants: [variant({ id: "v-500", price: 180_000, stock: 3 })], availability: { ...cake.availability, mode: "stocked" } });
    expect(priceLine(drink, "v-500", [], 3, ctx).ok).toBe(true);
    expect(priceLine(drink, "v-500", [], 4, ctx)).toMatchObject({ ok: false, error: { code: "out_of_stock" } });
    // Previews can skip the stock check.
    expect(priceLine(drink, "v-500", [], 4, { ...ctx, checkStock: false }).ok).toBe(true);
  });

  it("starts from each group's default choices", () => {
    expect(defaultSelections(cake, "v-8in")).toEqual([{ groupId: "flavour", choiceIds: ["vanilla"] }]);
  });

  it("treats identical configurations as equal regardless of order", () => {
    const a = canonicalSelections([{ groupId: "extras", choiceIds: ["topper", "candles"] }, { groupId: "flavour", choiceIds: ["vanilla"] }]);
    const b = canonicalSelections([{ groupId: "flavour", choiceIds: ["vanilla"] }, { groupId: "extras", choiceIds: ["candles", "topper"] }, { groupId: "message", text: "  " }]);
    expect(a).toBe(b);
  });
});

describe("totals", () => {
  const off = DEFAULT_SETTINGS.tax;

  it("subtotal − discount + delivery, with the discount spread across eligible lines", () => {
    const totals = computeTotals({ lineTotals: [3_000_000, 1_000_000], discountEligible: [true, false], discount: 300_000, deliveryFee: 200_000, tax: off });
    expect(totals).toMatchObject({ subtotal: 4_000_000, discountTotal: 300_000, deliveryFee: 200_000, taxTotal: 0, total: 3_900_000 });
    expect(totals.lineDiscounts).toEqual([300_000, 0]);
  });

  it("never discounts more than the eligible part of the cart", () => {
    const totals = computeTotals({ lineTotals: [100_000, 900_000], discountEligible: [true, false], discount: 500_000, deliveryFee: null, tax: off });
    expect(totals.discountTotal).toBe(100_000);
    expect(totals.total).toBe(900_000);
  });

  it("adds tax on the discounted items only, never on delivery", () => {
    const totals = computeTotals({ lineTotals: [1_000_000], discountEligible: [true], discount: 100_000, deliveryFee: 200_000, tax: { mode: "exclusive", ratePercent: 7.5, label: "VAT" } });
    expect(totals.taxTotal).toBe(67_500); // 7.5% of 900,000
    expect(totals.total).toBe(900_000 + 200_000 + 67_500);
  });

  it("reports included tax without changing the total", () => {
    const totals = computeTotals({ lineTotals: [1_075_000], discountEligible: [false], discount: 0, deliveryFee: 0, tax: { mode: "inclusive", ratePercent: 7.5, label: "VAT" } });
    expect(totals.taxIncluded).toBe(75_000);
    expect(totals.total).toBe(1_075_000);
  });

  it("caps percentage discounts and never exceeds the amount", () => {
    expect(discountFor({ type: "PERCENT", value: 10, maxDiscount: 500_000 }, 10_000_000)).toBe(500_000);
    expect(discountFor({ type: "FIXED", value: 2_000_000, maxDiscount: null }, 1_500_000)).toBe(1_500_000);
    expect(discountFor({ type: "FREE_DELIVERY", value: 0, maxDiscount: null }, 1_500_000)).toBe(0);
  });
});
