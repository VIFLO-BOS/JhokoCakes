import type { PaymentView } from "@/modules/orders/types";
import { MANUAL_METHOD_LABELS } from "@/components/admin/payments/schemas";

/** Wording shared by the staff payment screens. Isomorphic: no server imports. */

export type PaymentStatus = PaymentView["status"];
export type PaymentProvider = PaymentView["provider"];

export const PROVIDER_LABELS: Record<PaymentProvider, string> = { PAYSTACK: "Paystack", MANUAL: "Recorded by staff", NONE: "No payment needed" };
export const PURPOSE_LABELS: Record<PaymentView["purpose"], string> = { FULL: "Full payment", DEPOSIT: "Deposit", BALANCE: "Balance" };

/** What each status means, in plain words, for the payment page. */
export const STATUS_MEANINGS: Record<PaymentStatus, string> = {
  INITIATED: "The payment was created but the customer has not reached the payment page yet. No money has moved.",
  PENDING: "The customer was sent to Paystack and we are waiting to hear whether the payment went through. It is checked again automatically.",
  SUCCEEDED: "The money was received and credited to the order.",
  FAILED: "The payment was declined or failed. No money was taken; the customer can try again, which starts a new payment.",
  ABANDONED: "The customer left the payment page without paying. No money was taken.",
  EXPIRED: "The order's payment window closed before this payment was completed. No money was taken.",
  NEEDS_REVIEW:
    "Money arrived but it did not match what was asked (less than due, or in another currency). It is not credited to the order until someone accepts it as a part-payment or refunds it.",
  NOT_REQUIRED: "Nothing was due: a discount covered the whole order, so no payment was taken.",
};

/** "Card, Visa •••• 4081, GTBank" or the manual method's label. */
export function paymentMethodText(payment: Pick<PaymentView, "provider" | "channel" | "cardBrand" | "cardLast4" | "bank">): string | null {
  if (payment.provider === "MANUAL") return payment.channel ? (MANUAL_METHOD_LABELS[payment.channel as keyof typeof MANUAL_METHOD_LABELS] ?? payment.channel) : null;
  const parts = [payment.channel ? payment.channel.replace(/_/g, " ") : null, payment.cardBrand && payment.cardLast4 ? `${payment.cardBrand} •••• ${payment.cardLast4}` : null, payment.bank].filter(Boolean);
  const text = parts.join(", ");
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : null;
}

export const RECONCILIATION_ISSUES = {
  MISSING_LOCALLY: { label: "Not in our records", meaning: "Paystack shows a successful payment with this reference, but we have no payment for it." },
  MISSING_AT_PROVIDER: { label: "Not at Paystack", meaning: "We marked this payment successful, but Paystack has no matching transaction for the period." },
  AMOUNT_MISMATCH: { label: "Amounts differ", meaning: "Both sides have the payment, but the amount received is different." },
  STATUS_MISMATCH: { label: "Statuses differ", meaning: "Both sides have the payment, but one says it succeeded and the other does not." },
} as const;
