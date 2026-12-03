import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/server/db/prisma";
import { env } from "@/server/env";
import { logger } from "@/server/logger";
import { formatPhone } from "@/lib/phone";
import { formatBusinessAddress, getSettings } from "@/modules/settings";
import { renderEmail, type BrandFooter } from "@/server/email/render";
import { templates, type TemplateData, type TemplateName } from "@/server/email/templates";

/**
 * One way to send email (ARCHITECTURE §14).
 *
 *   - RESEND_API_KEY set  → sent through Resend's HTTP API.
 *   - not set (local dev) → written to .data/mail/ as an .html file so it can be opened and read.
 *     Nothing pretends to have been delivered: the log row says "LOGGED", not "SENT".
 *
 * Every attempt is recorded in the email_log table.
 */

export type SendOptions = { relatedType?: string; relatedId?: string; replyTo?: string };

export type SendResult = { ok: boolean; transport: "resend" | "file" | "memory"; id: string | null; error?: string };

/** Emails captured during automated tests, newest last. */
export const testOutbox: { to: string; subject: string; template: string; html: string; text: string }[] = [];

/** Business name, address and phone for the footer. Falls back to the bare brand if settings cannot be read. */
async function brandFooter(): Promise<BrandFooter> {
  const base: BrandFooter = { businessName: "Jhoko Cakes", addressLine: "", phone: "", siteUrl: env.NEXT_PUBLIC_SITE_URL };
  try {
    const business = await getSettings("business");
    return {
      businessName: business.name || base.businessName,
      addressLine: business.isPlaceholder ? "" : formatBusinessAddress(business),
      phone: business.isPlaceholder || !business.phone ? "" : formatPhone(business.phone),
      siteUrl: base.siteUrl,
    };
  } catch {
    return base;
  }
}

async function deliver(to: string, subject: string, html: string, text: string, options: SendOptions): Promise<SendResult> {
  if (env.NODE_ENV === "test") {
    return { ok: true, transport: "memory", id: null };
  }

  if (env.emailConfigured) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], subject, html, text, reply_to: options.replyTo }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 300);
      return { ok: false, transport: "resend", id: null, error: `Resend responded ${response.status}: ${detail}` };
    }
    const body = (await response.json()) as { id?: string };
    return { ok: true, transport: "resend", id: body.id ?? null };
  }

  // Local development: keep a readable copy on disk.
  const directory = path.join(process.cwd(), ".data", "mail");
  await mkdir(directory, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const safeTo = to.replace(/[^a-z0-9@._-]/gi, "_");
  const file = path.join(directory, `${stamp}__${safeTo}.html`);
  await writeFile(file, `<!-- To: ${to}\n     Subject: ${subject} -->\n${html}`, "utf8");
  return { ok: true, transport: "file", id: path.basename(file) };
}

/** Sends one templated email. Throws on failure so the outbox retries it. */
export async function sendTemplate<K extends TemplateName>(template: K, to: string, data: TemplateData[K], options: SendOptions = {}): Promise<SendResult> {
  const content = templates[template](data);
  const { html, text } = renderEmail(content, await brandFooter());

  if (env.NODE_ENV === "test") testOutbox.push({ to, subject: content.subject, template, html, text });

  let result: SendResult;
  try {
    result = await deliver(to, content.subject, html, text, options);
  } catch (error) {
    result = { ok: false, transport: env.emailConfigured ? "resend" : "file", id: null, error: error instanceof Error ? error.message : String(error) };
  }

  try {
    await prisma.emailLog.create({
      data: {
        toAddress: to,
        subject: content.subject,
        template,
        status: !result.ok ? "FAILED" : result.transport === "resend" ? "SENT" : "LOGGED",
        transport: result.transport,
        providerId: result.id,
        error: result.error ?? null,
        relatedType: options.relatedType ?? null,
        relatedId: options.relatedId ?? null,
      },
    });
  } catch (error) {
    logger.error("email.log_failed", { template, error });
  }

  if (!result.ok) {
    logger.error("email.send_failed", { template, error: result.error });
    throw new Error(`Email "${template}" could not be sent: ${result.error}`);
  }
  logger.info("email.sent", { template, transport: result.transport });
  return result;
}
