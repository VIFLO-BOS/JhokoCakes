import { createHmac, randomBytes } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";

/**
 * A stand-in for Paystack's API, for local development and automated tests ONLY.
 *
 *   pnpm sim:paystack          (listens on http://localhost:4010)
 *
 * The application talks to it exactly as it talks to Paystack: it initialises transactions,
 * redirects the customer to a payment page, receives signed webhooks, verifies, and refunds.
 * The real Paystack adapter runs unchanged; only PAYSTACK_BASE_URL differs.
 *
 * The app refuses to start a production deployment with PAYSTACK_BASE_URL set to anything
 * but Paystack itself (src/server/env.ts), so this can never take real orders.
 */

type Transaction = {
  id: number;
  reference: string;
  amount: number;
  /** What was actually "paid". Differs from `amount` for the under- and over-payment scenarios. */
  paidAmount: number;
  currency: string;
  email: string;
  callbackUrl: string;
  status: "pending" | "success" | "failed" | "abandoned";
  channel: string;
  createdAt: string;
  paidAt: string | null;
  message: string;
};

type Refund = { id: number; reference: string; amount: number; status: "pending" | "processed" | "failed" };

export type Outcome = "success" | "fail" | "underpay" | "overpay" | "abandon";

export type SimulatorOptions = { port?: number; secretKey: string; webhookUrl: string; refundDelayMs?: number; log?: (line: string) => void };

export type Simulator = {
  server: Server;
  url: string;
  transactions: Map<string, Transaction>;
  /** Completes a payment as a customer would on the payment page. Sends the webhook unless told not to. */
  complete: (reference: string, outcome: Outcome, options?: { sendWebhook?: boolean }) => Promise<Transaction | null>;
  /** Re-sends the webhook for a paid transaction (to test duplicate delivery). */
  sendChargeWebhook: (reference: string, options?: { signature?: string }) => Promise<number>;
  reset: () => void;
  close: () => Promise<void>;
};

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    request.on("error", reject);
  });
}

function json(response: ServerResponse, status: number, body: unknown) {
  response.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  response.end(JSON.stringify(body));
}

const naira = (kobo: number) => `₦${(kobo / 100).toLocaleString("en-NG", { minimumFractionDigits: kobo % 100 ? 2 : 0 })}`;
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);

function paymentPage(transaction: Transaction): string {
  const button = (outcome: Outcome, label: string, hint: string, primary = false) => `
    <button name="outcome" value="${outcome}" style="display:block;width:100%;text-align:left;margin:0 0 10px;padding:14px 18px;border-radius:14px;border:1px solid ${primary ? "#211714" : "#d9cfc4"};background:${primary ? "#211714" : "#fff"};color:${primary ? "#faf7f2" : "#38251f"};font:600 16px system-ui;cursor:pointer">
      ${label}<span style="display:block;font-weight:400;font-size:13px;opacity:.75;margin-top:2px">${hint}</span>
    </button>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Paystack simulator</title></head>
  <body style="margin:0;background:#faf7f2;font-family:system-ui,sans-serif;color:#38251f">
    <div style="background:#9a6412;color:#fff;padding:10px 14px;font:600 13px system-ui;text-align:center">Paystack simulator: development only. No real money moves.</div>
    <main style="max-width:420px;margin:0 auto;padding:24px 12px">
      <p style="margin:0;font-size:13px;letter-spacing:.12em;text-transform:uppercase;color:#8a6a35">Pay</p>
      <h1 style="margin:6px 0 4px;font:600 34px Georgia,serif">${naira(transaction.amount)}</h1>
      <p style="margin:0 0 4px;font-size:14px;color:#755344;overflow-wrap:anywhere">${escapeHtml(transaction.email)}</p>
      <p style="margin:0 0 22px;font-size:13px;color:#84695c;overflow-wrap:anywhere">Reference ${escapeHtml(transaction.reference)}</p>
      ${
        transaction.status === "pending"
          ? `<form method="post">
              ${button("success", "Pay successfully", "The normal case: the full amount is paid.", true)}
              ${button("fail", "Decline the payment", "The bank refuses the charge.")}
              ${button("underpay", "Pay less than the amount", "A bank transfer that falls short. Held for staff review.")}
              ${button("overpay", "Pay more than the amount", "The excess is flagged for refund.")}
              ${button("abandon", "Close without paying", "The customer gives up. The order stays unpaid.")}
            </form>`
          : `<p style="padding:14px 18px;border-radius:14px;background:#fff;border:1px solid #d9cfc4">This payment is already <strong>${transaction.status}</strong>.</p>
             <p><a href="${escapeHtml(transaction.callbackUrl)}" style="color:#38251f">Return to the shop</a></p>`
      }
    </main></body></html>`;
}

export function createSimulator(options: SimulatorOptions): Promise<Simulator> {
  const transactions = new Map<string, Transaction>();
  const refunds = new Map<number, Refund>();
  const log = options.log ?? (() => undefined);
  let nextId = 4_000_000_000 + Math.floor(Math.random() * 1_000_000);

  const sign = (body: string) => createHmac("sha512", options.secretKey).update(body, "utf8").digest("hex");

  async function postWebhook(payload: unknown, signatureOverride?: string): Promise<number> {
    const body = JSON.stringify(payload);
    try {
      const response = await fetch(options.webhookUrl, { method: "POST", headers: { "Content-Type": "application/json", "x-paystack-signature": signatureOverride ?? sign(body) }, body, signal: AbortSignal.timeout(30_000) });
      log(`webhook ${(payload as { event: string }).event} → ${response.status}`);
      return response.status;
    } catch (error) {
      log(`webhook failed: ${error instanceof Error ? error.message : String(error)}`);
      return 0;
    }
  }

  const chargePayload = (transaction: Transaction) => ({
    event: "charge.success",
    data: {
      id: transaction.id,
      status: "success",
      reference: transaction.reference,
      amount: transaction.paidAmount,
      currency: transaction.currency,
      channel: transaction.channel,
      paid_at: transaction.paidAt,
      fees: Math.min(200000, Math.round(transaction.paidAmount * 0.015) + (transaction.paidAmount >= 250000 ? 10000 : 0)),
      gateway_response: "Successful",
      customer: { email: transaction.email },
      authorization: { authorization_code: "AUTH_simulated", bin: "408408", last4: "4081", brand: "visa", card_type: "visa", bank: "TEST BANK" },
    },
  });

  const toApi = (transaction: Transaction) => {
    const charge = chargePayload(transaction).data;
    return { ...charge, status: transaction.status, amount: transaction.status === "success" ? transaction.paidAmount : transaction.amount, gateway_response: transaction.message, paid_at: transaction.paidAt, fees: transaction.status === "success" ? charge.fees : null };
  };

  async function complete(reference: string, outcome: Outcome, completeOptions: { sendWebhook?: boolean } = {}): Promise<Transaction | null> {
    const transaction = transactions.get(reference);
    if (!transaction || transaction.status !== "pending") return transaction ?? null;
    if (outcome === "abandon") {
      transaction.status = "abandoned";
      transaction.message = "The customer closed the payment page.";
      return transaction;
    }
    if (outcome === "fail") {
      transaction.status = "failed";
      transaction.message = "Declined by the bank.";
      return transaction;
    }
    transaction.status = "success";
    transaction.message = "Successful";
    transaction.paidAt = new Date().toISOString();
    transaction.paidAmount = outcome === "underpay" ? Math.max(100, Math.floor(transaction.amount / 2)) : outcome === "overpay" ? transaction.amount + 50000 : transaction.amount;
    if (outcome !== "success") transaction.channel = "bank_transfer";
    if (completeOptions.sendWebhook !== false) await postWebhook(chargePayload(transaction));
    return transaction;
  }

  const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? "/", "http://simulator");
    const path = url.pathname.replace(/\/$/, "") || "/";
    const method = request.method ?? "GET";
    try {
      // ── Customer-facing payment page ──
      const pay = /^\/pay\/([^/]+)$/.exec(path);
      if (pay) {
        const transaction = transactions.get(decodeURIComponent(pay[1]!));
        if (!transaction) {
          response.writeHead(404, { "Content-Type": "text/plain" }).end("Unknown payment reference");
          return;
        }
        if (method === "POST") {
          const outcome = new URLSearchParams(await readBody(request)).get("outcome") as Outcome | null;
          if (outcome) await complete(transaction.reference, outcome);
          const back = new URL(transaction.callbackUrl);
          back.searchParams.set("trxref", transaction.reference);
          back.searchParams.set("reference", transaction.reference);
          response.writeHead(303, { Location: back.toString() }).end();
          return;
        }
        response.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }).end(paymentPage(transaction));
        return;
      }

      // ── Test controls ──
      if (path === "/__sim/reset" && method === "POST") {
        transactions.clear();
        refunds.clear();
        return json(response, 200, { ok: true });
      }
      if (path === "/__sim/transactions" && method === "GET") return json(response, 200, [...transactions.values()]);
      if (path === "/__sim/complete" && method === "POST") {
        const body = JSON.parse((await readBody(request)) || "{}") as { reference?: string; outcome?: Outcome; sendWebhook?: boolean };
        const transaction = body.reference && body.outcome ? await complete(body.reference, body.outcome, { sendWebhook: body.sendWebhook }) : null;
        return json(response, transaction ? 200 : 404, transaction ?? { error: "unknown reference" });
      }

      // ── Paystack API ──
      if (!(request.headers.authorization ?? "").startsWith("Bearer ")) return json(response, 401, { status: false, message: "No Authorization Header was found" });

      if (path === "/transaction/initialize" && method === "POST") {
        const body = JSON.parse((await readBody(request)) || "{}") as { email?: string; amount?: number; reference?: string; callback_url?: string; currency?: string };
        if (!body.email || !Number.isInteger(body.amount) || (body.amount ?? 0) < 5000) return json(response, 400, { status: false, message: "Invalid amount or email" });
        const reference = body.reference ?? `sim_${randomBytes(8).toString("hex")}`;
        if (transactions.has(reference)) return json(response, 400, { status: false, message: "Duplicate Transaction Reference" });
        const transaction: Transaction = {
          id: (nextId += 1),
          reference,
          amount: body.amount!,
          paidAmount: 0,
          currency: body.currency ?? "NGN",
          email: body.email,
          callbackUrl: body.callback_url ?? "http://localhost:3000/",
          status: "pending",
          channel: "card",
          createdAt: new Date().toISOString(),
          paidAt: null,
          message: "Awaiting payment",
        };
        transactions.set(reference, transaction);
        log(`initialise ${reference} ${naira(transaction.amount)}`);
        return json(response, 200, { status: true, message: "Authorization URL created", data: { authorization_url: `${simulator.url}/pay/${encodeURIComponent(reference)}`, access_code: `sim_${randomBytes(6).toString("hex")}`, reference } });
      }

      const verify = /^\/transaction\/verify\/([^/]+)$/.exec(path);
      if (verify && method === "GET") {
        const transaction = transactions.get(decodeURIComponent(verify[1]!));
        if (!transaction) return json(response, 400, { status: false, message: "Transaction reference not found" });
        return json(response, 200, { status: true, message: "Verification successful", data: toApi(transaction) });
      }

      if (path === "/transaction" && method === "GET") {
        const from = url.searchParams.get("from") ? new Date(url.searchParams.get("from")!) : new Date(0);
        const to = url.searchParams.get("to") ? new Date(url.searchParams.get("to")!) : new Date();
        const rows = [...transactions.values()].filter((transaction) => {
          const at = new Date(transaction.paidAt ?? transaction.createdAt);
          return at >= from && at < to;
        });
        return json(response, 200, { status: true, message: "Transactions retrieved", data: rows.map(toApi), meta: { total: rows.length, page: 1, pageCount: 1, perPage: 100 } });
      }

      if (path === "/refund" && method === "POST") {
        const body = JSON.parse((await readBody(request)) || "{}") as { transaction?: string; amount?: number };
        const transaction = body.transaction ? transactions.get(body.transaction) : undefined;
        if (!transaction || transaction.status !== "success") return json(response, 400, { status: false, message: "Transaction not found or not successful" });
        const refund: Refund = { id: (nextId += 1), reference: transaction.reference, amount: body.amount ?? transaction.paidAmount, status: "pending" };
        refunds.set(refund.id, refund);
        log(`refund ${transaction.reference} ${naira(refund.amount)}`);
        setTimeout(() => {
          refund.status = "processed";
          void postWebhook({ event: "refund.processed", data: { id: refund.id, status: "processed", transaction_reference: refund.reference, amount: refund.amount, currency: transaction.currency } });
        }, options.refundDelayMs ?? 1500).unref();
        return json(response, 200, { status: true, message: "Refund has been queued for processing", data: { id: refund.id, status: "pending", amount: refund.amount } });
      }

      const refundStatus = /^\/refund\/(\d+)$/.exec(path);
      if (refundStatus && method === "GET") {
        const refund = refunds.get(Number(refundStatus[1]));
        if (!refund) return json(response, 404, { status: false, message: "Refund not found" });
        return json(response, 200, { status: true, message: "Refund retrieved", data: { id: refund.id, status: refund.status, amount: refund.amount } });
      }

      return json(response, 404, { status: false, message: "Not found" });
    } catch (error) {
      log(`error: ${error instanceof Error ? error.message : String(error)}`);
      return json(response, 500, { status: false, message: "Simulator error" });
    }
  });

  const simulator: Simulator = {
    server,
    url: "",
    transactions,
    complete,
    sendChargeWebhook: async (reference, webhookOptions = {}) => {
      const transaction = transactions.get(reference);
      return transaction && transaction.status === "success" ? postWebhook(chargePayload(transaction), webhookOptions.signature) : 0;
    },
    reset: () => {
      transactions.clear();
      refunds.clear();
    },
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(options.port ?? 4010, "127.0.0.1", () => {
      const address = server.address();
      simulator.url = `http://localhost:${typeof address === "object" && address ? address.port : options.port}`;
      resolve(simulator);
    });
  });
}

export default async function main() {
  if (process.env.APP_ENV === "production" || process.env.VERCEL_ENV === "production") {
    console.error("The Paystack simulator must never run against production.");
    process.exitCode = 1;
    return;
  }
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const simulator = await createSimulator({
    port: Number(process.env.SIM_PORT ?? 4010),
    secretKey: process.env.PAYSTACK_SECRET_KEY ?? "sk_test_local_simulator",
    webhookUrl: process.env.SIM_WEBHOOK_URL ?? `${site}/api/webhooks/paystack`,
    log: (line) => console.log(`[paystack-sim] ${line}`),
  });
  console.log(`[paystack-sim] listening on ${simulator.url}  (webhooks → ${site}/api/webhooks/paystack)`);
  console.log("[paystack-sim] development only: no real money moves. Press Ctrl+C to stop.");
  // Keep running until interrupted.
  await new Promise(() => undefined);
}
