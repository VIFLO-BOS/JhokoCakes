import { z } from "zod";
import { MAX_AMOUNT_KOBO, percentOf } from "@/lib/money";
import type { TaxSettings } from "@/modules/settings/types";

/**
 * The quotation builder's form rules. Plain Zod with no server imports. They follow
 * `quotationInputSchema` (which the Server Action applies again) with wording for each field,
 * and an empty money input (null) reads as "enter an amount" rather than a type error.
 */

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

function amount(missing: string) {
  return z.number({ error: missing }).int("Use whole kobo.").min(0, "Amounts cannot be negative.").max(MAX_AMOUNT_KOBO, "That amount is too large.");
}

export const quotationLineSchema = z.object({
  description: z.string().trim().min(2, "Describe this line.").max(300, "Keep the description under 300 characters."),
  quantity: z.number({ error: "Enter a quantity." }).int("Use a whole number.").min(1, "At least 1.").max(10000, "At most 10,000."),
  unitPrice: amount("Enter a price, or 0."),
});

export const quotationFormSchema = z
  .object({
    items: z.array(quotationLineSchema).min(1, "Add at least one line.").max(30, "A quotation can have up to 30 lines."),
    discount: amount("Enter a discount, or 0."),
    deliveryFee: amount("Enter a delivery fee, or 0."),
    depositAmount: amount("Enter the deposit."),
    fulfilmentMethod: z.enum(["DELIVERY", "PICKUP"]),
    fulfilmentNote: z.string().trim().max(600, "Keep this under 600 characters."),
    eventDate: z.string().regex(DATE, "Choose the event date."),
    eventTime: z.string().regex(TIME, "Enter a time such as 14:00, or leave it empty.").or(z.literal("")),
    validUntil: z.string().regex(DATE, "Choose the last day it can be accepted."),
    customerNote: z.string().trim().max(2000, "Keep the note under 2,000 characters."),
    internalNote: z.string().trim().max(2000, "Keep the note under 2,000 characters."),
  })
  .superRefine((value, ctx) => {
    const subtotal = value.items.reduce((total, item) => total + item.quantity * item.unitPrice, 0);
    if (value.discount > subtotal) ctx.addIssue({ code: "custom", path: ["discount"], message: "The discount cannot be more than the subtotal." });
    const beforeTax = subtotal - value.discount + value.deliveryFee;
    if (beforeTax > MAX_AMOUNT_KOBO) ctx.addIssue({ code: "custom", path: ["items"], message: "The total is too large." });
  });

export type QuotationFormInput = z.input<typeof quotationFormSchema>;
export type QuotationFormValues = z.output<typeof quotationFormSchema>;

export type QuotationTax = Pick<TaxSettings, "mode" | "ratePercent" | "label">;

/**
 * The form rules plus the ones that need the tax setting, checked as `saveQuotation` does: the
 * deposit may be anything up to the total the customer will be charged, tax included.
 */
export function quotationFormSchemaFor(tax: QuotationTax) {
  return quotationFormSchema.superRefine((value, ctx) => {
    const { beforeTax, total } = previewQuotation(value, tax);
    if (beforeTax <= MAX_AMOUNT_KOBO && total > MAX_AMOUNT_KOBO) ctx.addIssue({ code: "custom", path: ["items"], message: "The total is too large." });
    if (value.depositAmount > total) ctx.addIssue({ code: "custom", path: ["depositAmount"], message: "The deposit cannot be more than the total." });
  });
}

export type QuotationPreview = { subtotal: number; discount: number; deliveryFee: number; tax: number; total: number; beforeTax: number; deposit: number; balance: number };

function kobo(value: unknown): number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

/**
 * The figures the server will store for these values, worked out exactly as `saveQuotation`
 * does: tax is added only in "exclusive" mode, on the subtotal after the discount.
 * Blank or invalid inputs count as zero. The saved quotation's own figures are what is sent.
 */
export function previewQuotation(values: Partial<Pick<QuotationFormInput, "items" | "discount" | "deliveryFee" | "depositAmount">>, tax: QuotationTax): QuotationPreview {
  const subtotal = (values.items ?? []).reduce((total, item) => {
    const quantity = typeof item?.quantity === "number" && Number.isInteger(item.quantity) && item.quantity > 0 ? item.quantity : 0;
    return total + quantity * kobo(item?.unitPrice);
  }, 0);
  const discount = kobo(values.discount);
  const deliveryFee = kobo(values.deliveryFee);
  const taxAmount = tax.mode === "exclusive" && tax.ratePercent > 0 ? percentOf(Math.max(0, subtotal - discount), tax.ratePercent) : 0;
  const beforeTax = subtotal - discount + deliveryFee;
  const total = beforeTax + taxAmount;
  const deposit = kobo(values.depositAmount);
  return { subtotal, discount, deliveryFee, tax: taxAmount, total, beforeTax, deposit, balance: total - deposit };
}
