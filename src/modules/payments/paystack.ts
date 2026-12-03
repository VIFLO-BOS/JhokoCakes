import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import {
  ProviderError,
  type InitialiseInput,
  type InitialiseResult,
  type PaymentProvider,
  type ProviderTransaction,
  type RefundInput,
  type RefundResult,
  type VerifiedStatus,
  type VerifiedTransaction,
  type WebhookEvent,
  type WebhookParse,
} from "@/modules/payments/provider";

/**
 * Paystack adapter. Talks to Paystack's REST API with fetch: no SDK.
 * Amounts are in kobo on both sides, so there is no conversion to get wrong.
 */

type Envelope<T> = { status: boolean; message: string; data: T; meta?: { pageCount?: number; page?: number } };

type PaystackTransaction = {
  id?: number | string;
  status?: string;
  reference?: string;
  amount?: number;
  currency?: string;
  channel?: string;
  fees?: number | null;
  paid_at?: string | null;
  gateway_response?: string | null;
  authorization?: { brand?: string | null; card_type?: string | null; last4?: string | null; bank?: string | null } | null;
};

function mapStatus(status: string | undefined): VerifiedStatus {
  switch ((status ?? "").toLowerCase()) {
    case "success":
      return "success";
    case "failed":
    case "reversed":
      return "failed";
    case "abandoned":
      return "abandoned";
    default:
      // ongoing, pending, processing, queued
      return "pending";
  }
}

/** Removes fields we must not keep (reusable card authorisations) or do not need (customer details). */
export function redactPayload(payload: unknown): Record<string, unknown> {
  const strip = (value: unknown, depth: number): unknown => {
    if (depth > 6 || value === null || typeof value !== "object") return value;
    if (Array.isArray(value)) return value.slice(0, 50).map((item) => strip(item, depth + 1));
    const output: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(value as Record<string, unknown>)) {
      if (["authorization_code", "signature", "bin", "exp_month", "exp_year", "account_name", "customer", "ip_address", "log", "receiver_bank_account_number"].includes(key)) continue;
      output[key] = strip(inner, depth + 1);
    }
    return output;
  };
  return (strip(payload, 0) ?? {}) as Record<string, unknown>;
}

export class PaystackProvider implements PaymentProvider {
  readonly name = "PAYSTACK" as const;
  /** Paystack's minimum charge for NGN is ₦50. */
  readonly minimumAmount = 5000;

  constructor(
    private readonly secretKey: string,
    private readonly baseUrl: string,
  ) {}

  private async request<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<Envelope<T>> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers: { Authorization: `Bearer ${this.secretKey}`, "Content-Type": "application/json", Accept: "application/json" },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(20_000),
        cache: "no-store",
      });
    } catch (error) {
      throw new ProviderError(`Paystack could not be reached: ${error instanceof Error ? error.message : String(error)}`);
    }
    let parsed: Envelope<T> | null = null;
    try {
      parsed = (await response.json()) as Envelope<T>;
    } catch {
      // Fall through to the status check below.
    }
    if (!response.ok || !parsed || parsed.status !== true) {
      const message = parsed?.message ?? `HTTP ${response.status}`;
      // 4xx means our request was wrong or the object does not exist: retrying will not help.
      throw new ProviderError(`Paystack ${method} ${path.split("?")[0]} failed: ${message}`, { status: response.status, retryable: response.status >= 500 || response.status === 429 });
    }
    return parsed;
  }

  async initialise(input: InitialiseInput): Promise<InitialiseResult> {
    const result = await this.request<{ authorization_url: string; access_code?: string; reference: string }>("POST", "/transaction/initialize", {
      email: input.email,
      amount: input.amount,
      currency: input.currency,
      reference: input.reference,
      callback_url: input.callbackUrl,
      channels: input.channels,
      metadata: input.metadata,
    });
    if (!result.data?.authorization_url) throw new ProviderError("Paystack did not return a payment page address.", { retryable: false });
    return { redirectUrl: result.data.authorization_url, accessCode: result.data.access_code ?? null };
  }

  private toVerified(data: PaystackTransaction, fallbackMessage: string | null): VerifiedTransaction {
    return {
      status: mapStatus(data.status),
      amount: Number.isFinite(data.amount) ? Math.trunc(data.amount as number) : 0,
      currency: (data.currency ?? "NGN").toUpperCase(),
      providerTransactionId: data.id !== undefined && data.id !== null ? String(data.id) : null,
      channel: data.channel ?? null,
      fees: typeof data.fees === "number" ? Math.trunc(data.fees) : null,
      paidAt: data.paid_at ? new Date(data.paid_at) : null,
      cardBrand: data.authorization?.brand ?? data.authorization?.card_type ?? null,
      cardLast4: data.authorization?.last4 ?? null,
      bank: data.authorization?.bank ?? null,
      message: data.gateway_response ?? fallbackMessage,
    };
  }

  async verify(reference: string): Promise<VerifiedTransaction> {
    try {
      const result = await this.request<PaystackTransaction>("GET", `/transaction/verify/${encodeURIComponent(reference)}`);
      return this.toVerified(result.data ?? {}, result.message ?? null);
    } catch (error) {
      // Paystack answers 400/404 for a reference whose payment page was never opened.
      // That is "nothing has happened yet", not an error.
      if (error instanceof ProviderError && (error.status === 404 || error.status === 400)) {
        return { status: "pending", amount: 0, currency: "NGN", providerTransactionId: null, channel: null, fees: null, paidAt: null, cardBrand: null, cardLast4: null, bank: null, message: "No payment has been started for this reference." };
      }
      throw error;
    }
  }

  parseWebhook(rawBody: string, signature: string | null): WebhookParse {
    if (!signature) return { ok: false, reason: "bad_signature" };
    const expected = createHmac("sha512", this.secretKey).update(rawBody, "utf8").digest("hex");
    const given = Buffer.from(signature.trim().toLowerCase(), "utf8");
    const wanted = Buffer.from(expected, "utf8");
    if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) return { ok: false, reason: "bad_signature" };

    let body: { event?: unknown; data?: Record<string, unknown> };
    try {
      body = JSON.parse(rawBody) as typeof body;
    } catch {
      return { ok: false, reason: "bad_payload" };
    }
    const eventType = typeof body.event === "string" ? body.event : "";
    const data = body.data && typeof body.data === "object" ? body.data : null;
    if (!eventType || !data) return { ok: false, reason: "bad_payload" };

    const objectId = data.id !== undefined && data.id !== null ? String(data.id) : "";
    const payload = redactPayload(body);
    let event: WebhookEvent;

    if (eventType.startsWith("charge.")) {
      const reference = typeof data.reference === "string" ? data.reference : "";
      if (!reference) return { ok: false, reason: "bad_payload" };
      event = eventType === "charge.success" ? { kind: "charge", eventType, dedupeKey: `${eventType}:${objectId || reference}`, reference, payload } : { kind: "other", eventType, dedupeKey: `${eventType}:${objectId || reference}`, reference, payload };
    } else if (eventType.startsWith("refund.")) {
      const reference = typeof data.transaction_reference === "string" ? data.transaction_reference : "";
      if (!reference) return { ok: false, reason: "bad_payload" };
      const state = eventType === "refund.processed" ? "processed" : eventType === "refund.failed" ? "failed" : "pending";
      const amount = typeof data.amount === "number" ? Math.trunc(data.amount) : typeof data.amount === "string" && /^\d+$/.test(data.amount) ? Number(data.amount) : null;
      const refundId = objectId || (typeof data.refund_reference === "string" ? data.refund_reference : "");
      event = { kind: "refund", eventType, dedupeKey: `${eventType}:${refundId || reference}:${amount ?? ""}`, reference, providerRefundId: refundId || null, status: state, amount, payload };
    } else {
      const reference = typeof data.reference === "string" ? data.reference : null;
      event = { kind: "other", eventType, dedupeKey: `${eventType}:${objectId || reference || createHmac("sha256", "dedupe").update(rawBody).digest("hex").slice(0, 32)}`, reference, payload };
    }
    return { ok: true, event };
  }

  async refund(input: RefundInput): Promise<RefundResult> {
    const result = await this.request<{ id?: number | string; status?: string }>("POST", "/refund", {
      transaction: input.reference,
      amount: input.amount,
      currency: input.currency,
      merchant_note: input.reason.slice(0, 200),
    });
    const raw = (result.data?.status ?? "pending").toLowerCase();
    return {
      providerRefundId: result.data?.id !== undefined && result.data.id !== null ? String(result.data.id) : null,
      status: raw === "processed" ? "processed" : raw === "failed" ? "failed" : "pending",
      message: result.message ?? null,
    };
  }

  async refundStatus(providerRefundId: string): Promise<RefundResult["status"]> {
    const result = await this.request<{ status?: string }>("GET", `/refund/${encodeURIComponent(providerRefundId)}`);
    const raw = (result.data?.status ?? "pending").toLowerCase();
    return raw === "processed" ? "processed" : raw === "failed" ? "failed" : "pending";
  }

  async listTransactions(from: Date, to: Date): Promise<ProviderTransaction[]> {
    const output: ProviderTransaction[] = [];
    for (let page = 1; page <= 50; page += 1) {
      const query = `?perPage=100&page=${page}&from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`;
      const result = await this.request<PaystackTransaction[]>("GET", `/transaction${query}`);
      const rows = Array.isArray(result.data) ? result.data : [];
      for (const row of rows) {
        if (!row.reference) continue;
        output.push({
          reference: row.reference,
          amount: Math.trunc(row.amount ?? 0),
          currency: (row.currency ?? "NGN").toUpperCase(),
          status: mapStatus(row.status),
          fees: typeof row.fees === "number" ? Math.trunc(row.fees) : null,
          paidAt: row.paid_at ? new Date(row.paid_at) : null,
        });
      }
      const pageCount = result.meta?.pageCount ?? page;
      if (rows.length < 100 || page >= pageCount) break;
    }
    return output;
  }
}
