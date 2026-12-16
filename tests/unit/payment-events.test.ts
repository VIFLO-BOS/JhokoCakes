import { describe, expect, it } from "vitest";
import { __test } from "@/modules/payments/queries";

const { eventSummary } = __test;

describe("payment event summaries", () => {
  it("reads webhook payloads, which keep their fields under data", () => {
    const charge = {
      event: "charge.success",
      data: { id: 4000979967, fees: 16750, amount: 450000, status: "success", channel: "bank_transfer", currency: "NGN", reference: "JC-1", gateway_response: "Successful" },
    };
    expect(eventSummary(charge)).toBe("status success · amount ₦4,500 · bank transfer · “Successful”");
    const refund = { event: "refund.processed", data: { id: 1, amount: 100000, status: "processed", currency: "NGN", transaction_reference: "JC-1" } };
    expect(eventSummary(refund)).toBe("status processed · amount ₦1,000");
  });

  it("reads verification results, which keep their fields at the top", () => {
    expect(eventSummary({ amount: 225000, status: "success", channel: "card", message: "Successful", currency: "NGN" })).toBe("status success · amount ₦2,250 · card · “Successful”");
  });

  it("says nothing about payloads it does not understand", () => {
    expect(eventSummary(null)).toBe("");
    expect(eventSummary("charge.success")).toBe("");
    expect(eventSummary({ data: [1, 2] })).toBe("");
  });
});
