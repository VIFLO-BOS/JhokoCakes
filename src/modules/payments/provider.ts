/**
 * The payment abstraction (ARCHITECTURE §10.4). Everything outside this folder talks to a
 * PaymentProvider, never to Paystack directly, so another provider can be added without
 * touching checkout, orders or the dashboard.
 */

export type InitialiseInput = {
  /** Our own unique reference for this attempt. */
  reference: string;
  /** Kobo. Always computed on the server. */
  amount: number;
  currency: string;
  email: string;
  /** Where the provider sends the customer afterwards. */
  callbackUrl: string;
  /** Payment methods to offer, in the provider's vocabulary. */
  channels: string[];
  metadata: Record<string, string | number>;
};

export type InitialiseResult = { redirectUrl: string; accessCode: string | null };

export type VerifiedStatus = "success" | "failed" | "abandoned" | "pending";

/** What the provider says about a transaction when asked directly. This is the only source of truth for money. */
export type VerifiedTransaction = {
  status: VerifiedStatus;
  /** Kobo actually charged. */
  amount: number;
  currency: string;
  providerTransactionId: string | null;
  channel: string | null;
  fees: number | null;
  paidAt: Date | null;
  cardBrand: string | null;
  cardLast4: string | null;
  bank: string | null;
  /** The provider's own explanation, shown to staff and (for failures) summarised to customers. */
  message: string | null;
};

export type WebhookEvent =
  | { kind: "charge"; eventType: string; dedupeKey: string; reference: string; payload: Record<string, unknown> }
  | { kind: "refund"; eventType: string; dedupeKey: string; reference: string; providerRefundId: string | null; status: "pending" | "processed" | "failed"; amount: number | null; payload: Record<string, unknown> }
  | { kind: "other"; eventType: string; dedupeKey: string; reference: string | null; payload: Record<string, unknown> };

export type WebhookParse = { ok: true; event: WebhookEvent } | { ok: false; reason: "bad_signature" | "bad_payload" };

export type RefundInput = { reference: string; amount: number; currency: string; reason: string };
export type RefundResult = { providerRefundId: string | null; status: "pending" | "processed" | "failed"; message: string | null };

export type ProviderTransaction = { reference: string; amount: number; currency: string; status: VerifiedStatus; fees: number | null; paidAt: Date | null };

export interface PaymentProvider {
  readonly name: "PAYSTACK";
  /** Smallest amount the provider will charge, in kobo. */
  readonly minimumAmount: number;
  initialise(input: InitialiseInput): Promise<InitialiseResult>;
  verify(reference: string): Promise<VerifiedTransaction>;
  /** Authenticates and decodes a webhook from the raw request body. */
  parseWebhook(rawBody: string, signature: string | null): WebhookParse;
  refund(input: RefundInput): Promise<RefundResult>;
  /** Where a refund stands, asked directly. Used when a refund webhook has not arrived. */
  refundStatus(providerRefundId: string): Promise<RefundResult["status"]>;
  /** Transactions the provider recorded between two instants, for reconciliation. */
  listTransactions(from: Date, to: Date): Promise<ProviderTransaction[]>;
}

/** Thrown when the provider cannot be reached or answers with an error. The message is safe to log, not to show. */
export class ProviderError extends Error {
  readonly status: number | null;
  readonly retryable: boolean;
  constructor(message: string, options: { status?: number | null; retryable?: boolean } = {}) {
    super(message);
    this.name = "ProviderError";
    this.status = options.status ?? null;
    this.retryable = options.retryable ?? true;
  }
}
