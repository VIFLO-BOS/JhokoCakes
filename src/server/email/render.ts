import "server-only";
import { formatMoney } from "@/lib/money";

/**
 * Brand email layout. Emails are built from a small set of blocks so every message
 * looks the same and has a plain-text version. Table-based markup with inline styles,
 * because that is what email clients render reliably.
 */

export type EmailBlock =
  | { type: "text"; text: string }
  | { type: "button"; label: string; url: string }
  | { type: "facts"; rows: { label: string; value: string }[] }
  | { type: "items"; items: EmailLine[]; totals: { label: string; value: string; strong?: boolean }[] }
  | { type: "quote"; text: string; attribution?: string }
  | { type: "note"; text: string }
  | { type: "divider" };

export type EmailLine = { name: string; detail?: string; quantity: number; total: number };

export type EmailContent = {
  subject: string;
  /** Short line shown by inbox previews. */
  preheader: string;
  heading: string;
  blocks: EmailBlock[];
};

const C = {
  ivory: "#FAF7F2",
  white: "#FFFFFF",
  blush: "#EAD8D0",
  champagne: "#D6BD92",
  cocoa: "#755344",
  espresso: "#38251F",
  deep: "#211714",
  muted: "#84695C",
  line: "#E9E1D8",
};

const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "-apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function paragraphs(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((part) => `<p style="margin:0 0 16px;font:400 16px/1.6 ${SANS};color:${C.espresso};">${escapeHtml(part).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

function blockHtml(block: EmailBlock): string {
  switch (block.type) {
    case "text":
      return paragraphs(block.text);
    case "button":
      return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;"><tr><td style="border-radius:999px;background:${C.deep};">
        <a href="${escapeHtml(block.url)}" style="display:inline-block;padding:14px 28px;font:600 15px/1 ${SANS};color:${C.ivory};text-decoration:none;border-radius:999px;">${escapeHtml(block.label)}</a>
      </td></tr></table>`;
    case "facts":
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;border-top:1px solid ${C.line};">${block.rows
        .map(
          (row) => `<tr>
          <td style="padding:10px 12px 10px 0;border-bottom:1px solid ${C.line};font:400 14px/1.4 ${SANS};color:${C.muted};vertical-align:top;width:40%;">${escapeHtml(row.label)}</td>
          <td style="padding:10px 0;border-bottom:1px solid ${C.line};font:500 14px/1.4 ${SANS};color:${C.espresso};vertical-align:top;">${escapeHtml(row.value).replace(/\n/g, "<br>")}</td>
        </tr>`,
        )
        .join("")}</table>`;
    case "items":
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;border-top:1px solid ${C.line};">${block.items
        .map(
          (item) => `<tr>
          <td style="padding:12px 12px 12px 0;border-bottom:1px solid ${C.line};vertical-align:top;">
            <div style="font:600 15px/1.4 ${SANS};color:${C.espresso};">${escapeHtml(item.name)} <span style="font-weight:400;color:${C.muted};">× ${item.quantity}</span></div>
            ${item.detail ? `<div style="font:400 13px/1.5 ${SANS};color:${C.muted};margin-top:2px;">${escapeHtml(item.detail).replace(/\n/g, "<br>")}</div>` : ""}
          </td>
          <td align="right" style="padding:12px 0;border-bottom:1px solid ${C.line};font:600 15px/1.4 ${SANS};color:${C.espresso};vertical-align:top;white-space:nowrap;">${formatMoney(item.total)}</td>
        </tr>`,
        )
        .join("")}${block.totals
        .map(
          (row) => `<tr>
          <td style="padding:8px 12px 0 0;font:${row.strong ? 600 : 400} ${row.strong ? 16 : 14}px/1.4 ${SANS};color:${row.strong ? C.espresso : C.muted};">${escapeHtml(row.label)}</td>
          <td align="right" style="padding:8px 0 0;font:${row.strong ? 700 : 500} ${row.strong ? 16 : 14}px/1.4 ${SANS};color:${C.espresso};white-space:nowrap;">${escapeHtml(row.value)}</td>
        </tr>`,
        )
        .join("")}</table>`;
    case "quote":
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;"><tr><td style="padding:16px 20px;background:${C.ivory};border-left:3px solid ${C.champagne};border-radius:0 12px 12px 0;">
        <div style="font:400 15px/1.6 ${SANS};color:${C.espresso};">${escapeHtml(block.text).replace(/\n/g, "<br>")}</div>
        ${block.attribution ? `<div style="font:500 13px/1.4 ${SANS};color:${C.muted};margin-top:8px;">${escapeHtml(block.attribution)}</div>` : ""}
      </td></tr></table>`;
    case "note":
      return `<p style="margin:0 0 16px;font:400 13px/1.6 ${SANS};color:${C.muted};">${escapeHtml(block.text).replace(/\n/g, "<br>")}</p>`;
    case "divider":
      return `<div style="height:1px;background:${C.line};margin:8px 0 24px;"></div>`;
  }
}

function blockText(block: EmailBlock): string {
  switch (block.type) {
    case "text":
    case "note":
      return block.text;
    case "button":
      return `${block.label}: ${block.url}`;
    case "facts":
      return block.rows.map((row) => `${row.label}: ${row.value}`).join("\n");
    case "items":
      return [
        ...block.items.map((item) => `${item.name} × ${item.quantity}: ${formatMoney(item.total)}${item.detail ? `\n  ${item.detail.replace(/\n/g, "\n  ")}` : ""}`),
        "",
        ...block.totals.map((row) => `${row.label}: ${row.value}`),
      ].join("\n");
    case "quote":
      return `"${block.text}"${block.attribution ? ` (${block.attribution})` : ""}`;
    case "divider":
      // A blank line: the plain-text version has no rules.
      return "";
  }
}

export type BrandFooter = { businessName: string; addressLine: string; phone: string; siteUrl: string };

export function renderEmail(content: EmailContent, footer: BrandFooter): { html: string; text: string } {
  const body = content.blocks.map(blockHtml).join("\n");
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<title>${escapeHtml(content.subject)}</title>
</head>
<body style="margin:0;padding:0;background:${C.ivory};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(content.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.ivory};">
  <tr><td align="center" style="padding:32px 12px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;">
      <tr><td align="center" style="padding:0 0 24px;">
        <a href="${escapeHtml(footer.siteUrl)}" style="font:500 26px/1 ${SERIF};color:${C.espresso};text-decoration:none;letter-spacing:-0.01em;">${escapeHtml(footer.businessName)}</a>
      </td></tr>
      <tr><td style="background:${C.white};border-radius:24px;padding:36px 28px;border:1px solid ${C.line};">
        <h1 style="margin:0 0 20px;font:500 28px/1.2 ${SERIF};color:${C.espresso};letter-spacing:-0.01em;">${escapeHtml(content.heading)}</h1>
        ${body}
      </td></tr>
      <tr><td align="center" style="padding:24px 12px 0;font:400 12px/1.6 ${SANS};color:${C.muted};">
        ${escapeHtml(footer.businessName)}${footer.addressLine ? ` · ${escapeHtml(footer.addressLine)}` : ""}${footer.phone ? ` · ${escapeHtml(footer.phone)}` : ""}<br>
        <a href="${escapeHtml(footer.siteUrl)}" style="color:${C.cocoa};">${escapeHtml(footer.siteUrl.replace(/^https?:\/\//, ""))}</a>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;

  const text = [content.heading, "", ...content.blocks.map(blockText), "", footer.businessName, footer.siteUrl].join("\n\n").replace(/\n{3,}/g, "\n\n");
  return { html, text };
}
