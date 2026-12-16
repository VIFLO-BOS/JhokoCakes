import { describe, expect, it } from "vitest";
import { previewQuotation, quotationFormSchemaFor, type QuotationTax } from "@/components/admin/custom-orders/quotation-form";
import { quotationInputSchema } from "@/modules/custom-orders/types";

const exclusive: QuotationTax = { mode: "exclusive", ratePercent: 7.5, label: "VAT" };
const off: QuotationTax = { mode: "off", ratePercent: 0, label: "VAT" };

/** ₦100,000 cake + ₦5,000 delivery − ₦10,000 discount. With 7.5% added on (100,000 − 10,000): ₦101,750. */
function values(depositAmount: number) {
  return {
    items: [{ description: "Three-tier red velvet cake", quantity: 1, unitPrice: 10_000_000 }],
    discount: 1_000_000,
    deliveryFee: 500_000,
    depositAmount,
    fulfilmentMethod: "DELIVERY" as const,
    fulfilmentNote: "Lekki Phase 1",
    eventDate: "2027-02-14",
    eventTime: "",
    validUntil: "2027-02-01",
    customerNote: "",
    internalNote: "",
  };
}

const depositIssues = (result: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) => (result.error?.issues ?? []).filter((issue) => issue.path[0] === "depositAmount");

describe("previewQuotation", () => {
  it("adds exclusive tax on the subtotal after the discount, as saveQuotation does", () => {
    const preview = previewQuotation(values(0), exclusive);
    expect(preview.tax).toBe(675_000);
    expect(preview.beforeTax).toBe(9_500_000);
    expect(preview.total).toBe(10_175_000);
  });

  it("adds no tax when tax is off", () => {
    expect(previewQuotation(values(0), off).total).toBe(9_500_000);
  });
});

describe("quotation deposit checks", () => {
  const fullWithTax = 10_175_000;

  it("server schema accepts a deposit of the full total when tax is added on top", () => {
    expect(quotationInputSchema.safeParse(values(fullWithTax)).success).toBe(true);
  });

  it("builder accepts a deposit of the full total, tax included", () => {
    expect(depositIssues(quotationFormSchemaFor(exclusive).safeParse(values(fullWithTax)))).toHaveLength(0);
  });

  it("builder rejects a deposit above the total, tax included", () => {
    expect(depositIssues(quotationFormSchemaFor(exclusive).safeParse(values(fullWithTax + 1)))).toHaveLength(1);
  });

  it("builder compares with the pre-tax total when tax is off", () => {
    expect(depositIssues(quotationFormSchemaFor(off).safeParse(values(9_500_000)))).toHaveLength(0);
    expect(depositIssues(quotationFormSchemaFor(off).safeParse(values(9_500_001)))).toHaveLength(1);
  });
});
