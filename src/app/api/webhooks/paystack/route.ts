import { drainAfterResponse } from "@/server/outbox/dispatch";
import { handlePaystackWebhook } from "@/modules/payments";

/**
 * Paystack webhook receiver (ARCHITECTURE §10.5).
 * The body is read as raw text: the signature is computed over the exact bytes Paystack sent,
 * so it must not be parsed first.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const result = await handlePaystackWebhook(rawBody, request.headers.get("x-paystack-signature"));
  if (result.status === 200) drainAfterResponse(result.orderId);
  return new Response(result.body, { status: result.status, headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" } });
}
