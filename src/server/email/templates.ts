import "server-only";
import { formatMoney } from "@/lib/money";
import type { EmailBlock, EmailContent, EmailLine } from "@/server/email/render";

/**
 * Every email the system sends, in one place. Each template takes plain data and returns content
 * blocks; nothing here touches a database. Add a template by adding a key to `TemplateData`
 * and a builder to `templates`.
 */

/** A compact description of an order for emails. Built by modules/orders. */
export type EmailOrder = {
  orderNumber: string;
  customerName: string;
  lines: EmailLine[];
  subtotal: number;
  discountTotal: number;
  deliveryFee: number;
  taxTotal: number;
  total: number;
  amountPaid: number;
  /** "Delivery to 12 Example Road, Ikeja" or "Pickup at Jhoko Cakes Studio". */
  fulfilment: string;
  /** "Saturday, 24 December 2026, 9:00 AM – 12:00 PM". */
  scheduled: string;
  trackUrl: string;
  payUrl: string;
};

export type TemplateData = {
  "verify-email": { name: string; url: string };
  "password-reset": { name: string; url: string };
  "staff-invite": { name: string; url: string; roleLabel: string; invitedBy: string };
  "order-payment-reminder": { order: EmailOrder; expiresAt: string };
  "order-confirmed": { order: EmailOrder; depositOnly: boolean };
  "order-status": { order: EmailOrder; statusLabel: string; message: string };
  "order-cancelled": { order: EmailOrder; reason: string; refundNote: string };
  "order-expired": { order: EmailOrder };
  "refund-update": { order: Pick<EmailOrder, "orderNumber" | "customerName">; amount: number; state: "requested" | "processed" | "failed"; note: string };
  "balance-due": { order: EmailOrder; balance: number };
  "review-request": { name: string; orderNumber: string; items: string[]; url: string };
  "inquiry-received": { name: string; reference: string; eventDate: string; url: string };
  "inquiry-message": { name: string; reference: string; message: string; from: string; url: string };
  "quotation-sent": { name: string; quoteNumber: string; total: number; depositAmount: number; validUntil: string; note: string; url: string; revised: boolean };
  "quotation-accepted": { name: string; quoteNumber: string; orderNumber: string; depositAmount: number; payUrl: string };
  "newsletter-welcome": { unsubscribeUrl: string };
  "contact-received": { name: string };
  "staff-new-order": { order: EmailOrder; adminUrl: string };
  "staff-payment-review": { orderNumber: string; reference: string; reason: string; adminUrl: string };
  "staff-new-inquiry": { reference: string; name: string; eventType: string; eventDate: string; adminUrl: string };
  "staff-quotation-response": { quoteNumber: string; name: string; accepted: boolean; reason: string; adminUrl: string };
  "staff-contact-message": { name: string; email: string; phone: string; subject: string; message: string; adminUrl: string };
  "staff-low-stock": { items: { name: string; detail: string }[]; adminUrl: string };
  "staff-system-alert": { title: string; detail: string; adminUrl: string };
};

export type TemplateName = keyof TemplateData;

function orderBlocks(order: EmailOrder): EmailBlock[] {
  const totals: { label: string; value: string; strong?: boolean }[] = [{ label: "Subtotal", value: formatMoney(order.subtotal) }];
  if (order.discountTotal > 0) totals.push({ label: "Discount", value: `−${formatMoney(order.discountTotal)}` });
  if (order.deliveryFee > 0) totals.push({ label: "Delivery", value: formatMoney(order.deliveryFee) });
  if (order.taxTotal > 0) totals.push({ label: "Tax", value: formatMoney(order.taxTotal) });
  totals.push({ label: "Total", value: formatMoney(order.total), strong: true });
  if (order.amountPaid > 0 && order.amountPaid < order.total) {
    totals.push({ label: "Paid so far", value: formatMoney(order.amountPaid) });
    totals.push({ label: "Balance", value: formatMoney(order.total - order.amountPaid), strong: true });
  }
  return [
    { type: "items", items: order.lines, totals },
    {
      type: "facts",
      rows: [
        { label: "Order", value: order.orderNumber },
        { label: "When", value: order.scheduled },
        { label: "How", value: order.fulfilment },
      ],
    },
  ];
}

const firstName = (name: string) => name.trim().split(/\s+/)[0] || "there";

export const templates: { [K in TemplateName]: (data: TemplateData[K]) => EmailContent } = {
  "verify-email": ({ name, url }) => ({
    subject: "Confirm your email address",
    preheader: "One tap to confirm your Jhoko Cakes account.",
    heading: `Welcome, ${firstName(name)}`,
    blocks: [
      { type: "text", text: "Thank you for creating an account. Please confirm your email address so we can keep your orders safe and attach earlier guest orders to your account." },
      { type: "button", label: "Confirm email address", url },
      { type: "note", text: "This link works for 24 hours. If you did not create an account, you can ignore this message." },
    ],
  }),

  "password-reset": ({ name, url }) => ({
    subject: "Reset your password",
    preheader: "Choose a new password for your Jhoko Cakes account.",
    heading: "Reset your password",
    blocks: [
      { type: "text", text: `Hello ${firstName(name)}, we received a request to reset your password.` },
      { type: "button", label: "Choose a new password", url },
      { type: "note", text: "This link works for one hour and can be used once. If you did not ask for it, your password has not changed and you can ignore this message." },
    ],
  }),

  "staff-invite": ({ name, url, roleLabel, invitedBy }) => ({
    subject: "You have been added to the Jhoko Cakes dashboard",
    preheader: "Set your password to get started.",
    heading: `Welcome to the team, ${firstName(name)}`,
    blocks: [
      { type: "text", text: `${invitedBy} has given you access to the Jhoko Cakes dashboard as: ${roleLabel}.` },
      { type: "button", label: "Set your password", url },
      { type: "note", text: "This link works for one hour. After signing in you will be asked to set up two-step verification." },
    ],
  }),

  "order-payment-reminder": ({ order, expiresAt }) => ({
    subject: `Complete your order ${order.orderNumber}`,
    preheader: "Your order is saved and waiting for payment.",
    heading: "Your order is waiting",
    blocks: [
      { type: "text", text: `Hello ${firstName(order.customerName)}, we have saved your order but have not received payment yet. We are holding your items until ${expiresAt}.` },
      { type: "button", label: "Complete payment", url: order.payUrl },
      ...orderBlocks(order),
      { type: "note", text: "If you have already paid, there is nothing more to do: we will confirm as soon as the payment reaches us." },
    ],
  }),

  "order-confirmed": ({ order, depositOnly }) => ({
    subject: `Order confirmed: ${order.orderNumber}`,
    preheader: depositOnly ? "We have received your deposit and started on your order." : "Thank you. We have received your payment.",
    heading: "Thank you, your order is confirmed",
    blocks: [
      {
        type: "text",
        text: depositOnly
          ? `Hello ${firstName(order.customerName)}, we have received your deposit and your order is now in our production schedule. We will be in touch about the balance before your order is ready.`
          : `Hello ${firstName(order.customerName)}, we have received your payment and your order is now in our production schedule.`,
      },
      ...orderBlocks(order),
      { type: "button", label: "Track your order", url: order.trackUrl },
      { type: "note", text: "This email is your receipt. Keep the tracking link private: it opens your order without signing in." },
    ],
  }),

  "order-status": ({ order, statusLabel, message }) => ({
    subject: `${statusLabel}: order ${order.orderNumber}`,
    preheader: message,
    heading: statusLabel,
    blocks: [
      { type: "text", text: `Hello ${firstName(order.customerName)}, ${message}` },
      {
        type: "facts",
        rows: [
          { label: "Order", value: order.orderNumber },
          { label: "When", value: order.scheduled },
          { label: "How", value: order.fulfilment },
        ],
      },
      { type: "button", label: "Track your order", url: order.trackUrl },
    ],
  }),

  "order-cancelled": ({ order, reason, refundNote }) => ({
    subject: `Order cancelled: ${order.orderNumber}`,
    preheader: "Your order has been cancelled.",
    heading: "Your order has been cancelled",
    blocks: [
      { type: "text", text: `Hello ${firstName(order.customerName)}, order ${order.orderNumber} has been cancelled.${reason ? `\n\nReason: ${reason}` : ""}` },
      ...(refundNote ? [{ type: "text", text: refundNote } as EmailBlock] : []),
      { type: "note", text: "If this is unexpected, reply to this email or contact us and we will help." },
    ],
  }),

  "order-expired": ({ order }) => ({
    subject: `Order ${order.orderNumber} was not completed`,
    preheader: "We released the items because payment did not arrive in time.",
    heading: "Your order was not completed",
    blocks: [
      { type: "text", text: `Hello ${firstName(order.customerName)}, we did not receive payment for order ${order.orderNumber} in time, so we have released the items and your delivery slot. Nothing has been charged.` },
      { type: "note", text: "If you did pay, please contact us with your payment reference and we will sort it out straight away." },
    ],
  }),

  "refund-update": ({ order, amount, state, note }) => ({
    subject:
      state === "processed" ? `Refund sent for order ${order.orderNumber}` : state === "failed" ? `Refund problem on order ${order.orderNumber}` : `Refund started for order ${order.orderNumber}`,
    preheader: `${formatMoney(amount)} ${state === "processed" ? "has been refunded" : state === "failed" ? "could not be refunded automatically" : "is being refunded"}.`,
    heading: state === "processed" ? "Your refund has been sent" : state === "failed" ? "We could not complete your refund automatically" : "Your refund is on its way",
    blocks: [
      {
        type: "text",
        text:
          state === "processed"
            ? `Hello ${firstName(order.customerName)}, we have refunded ${formatMoney(amount)} for order ${order.orderNumber}. Depending on your bank it can take a few working days to appear.`
            : state === "failed"
              ? `Hello ${firstName(order.customerName)}, a refund of ${formatMoney(amount)} for order ${order.orderNumber} did not go through. We are handling it and will contact you.`
              : `Hello ${firstName(order.customerName)}, we have started a refund of ${formatMoney(amount)} for order ${order.orderNumber}.`,
      },
      ...(note ? [{ type: "note", text: note } as EmailBlock] : []),
    ],
  }),

  "balance-due": ({ order, balance }) => ({
    subject: `Balance due for order ${order.orderNumber}`,
    preheader: `${formatMoney(balance)} remains to be paid before your order is ready.`,
    heading: "Your balance is due",
    blocks: [
      { type: "text", text: `Hello ${firstName(order.customerName)}, your order is nearly ready. The remaining balance is ${formatMoney(balance)}.` },
      { type: "button", label: "Pay the balance", url: order.payUrl },
      ...orderBlocks(order),
    ],
  }),

  "review-request": ({ name, orderNumber, items, url }) => ({
    subject: "How was your order?",
    preheader: "A minute of your time helps other customers choose.",
    heading: "We hope it was delicious",
    blocks: [
      { type: "text", text: `Hello ${firstName(name)}, thank you for order ${orderNumber}. We would love to know what you thought of:\n\n${items.map((item) => `• ${item}`).join("\n")}` },
      { type: "button", label: "Leave a review", url },
    ],
  }),

  "inquiry-received": ({ name, reference, eventDate, url }) => ({
    subject: `We have your custom cake request (${reference})`,
    preheader: "We will reply with questions or a quotation shortly.",
    heading: "Your request is with our cake artists",
    blocks: [
      { type: "text", text: `Hello ${firstName(name)}, thank you for telling us about your celebration on ${eventDate}. We will review your request and reply with any questions or a quotation.` },
      { type: "facts", rows: [{ label: "Reference", value: reference }] },
      { type: "button", label: "View your request", url },
      { type: "note", text: "Keep this link private: it opens your request without signing in." },
    ],
  }),

  "inquiry-message": ({ name, reference, message, from, url }) => ({
    subject: `New message about your request ${reference}`,
    preheader: message.slice(0, 110),
    heading: "You have a new message",
    blocks: [
      { type: "text", text: `Hello ${firstName(name)}, there is a new message about your custom cake request.` },
      { type: "quote", text: message, attribution: from },
      { type: "button", label: "Reply", url },
    ],
  }),

  "quotation-sent": ({ name, quoteNumber, total, depositAmount, validUntil, note, url, revised }) => ({
    subject: revised ? `Updated quotation ${quoteNumber}` : `Your quotation ${quoteNumber}`,
    preheader: `${formatMoney(total)} in total. Valid until ${validUntil}.`,
    heading: revised ? "Your quotation has been updated" : "Your quotation is ready",
    blocks: [
      { type: "text", text: `Hello ${firstName(name)}, ${revised ? "we have updated your quotation. The earlier version no longer applies." : "we have prepared a quotation for your custom order."}` },
      {
        type: "facts",
        rows: [
          { label: "Quotation", value: quoteNumber },
          { label: "Total", value: formatMoney(total) },
          { label: "Deposit to confirm", value: formatMoney(depositAmount) },
          { label: "Valid until", value: validUntil },
        ],
      },
      ...(note ? [{ type: "quote", text: note, attribution: "From our team" } as EmailBlock] : []),
      { type: "button", label: "View and accept", url },
      { type: "note", text: "Keep this link private: it lets the holder accept the quotation." },
    ],
  }),

  "quotation-accepted": ({ name, quoteNumber, orderNumber, depositAmount, payUrl }) => ({
    subject: `Quotation ${quoteNumber} accepted`,
    preheader: "Pay the deposit to confirm your order.",
    heading: "Thank you. One step left",
    blocks: [
      { type: "text", text: `Hello ${firstName(name)}, you have accepted quotation ${quoteNumber}. We have created order ${orderNumber}. Pay the deposit of ${formatMoney(depositAmount)} to confirm it and secure your date.` },
      { type: "button", label: "Pay the deposit", url: payUrl },
    ],
  }),

  "newsletter-welcome": ({ unsubscribeUrl }) => ({
    subject: "You are on the list",
    preheader: "New cakes, seasonal menus and occasional offers.",
    heading: "Thank you for subscribing",
    blocks: [
      { type: "text", text: "You will hear from us when we launch new cakes, seasonal menus and the occasional offer. Nothing more." },
      { type: "note", text: `Changed your mind? Unsubscribe here: ${unsubscribeUrl}` },
    ],
  }),

  "contact-received": ({ name }) => ({
    subject: "We have your message",
    preheader: "Thank you for getting in touch.",
    heading: "Thank you for getting in touch",
    blocks: [{ type: "text", text: `Hello ${firstName(name)}, we have received your message and will reply as soon as we can.` }],
  }),

  "staff-new-order": ({ order, adminUrl }) => ({
    subject: `New order ${order.orderNumber} — ${formatMoney(order.total)}`,
    preheader: `${order.customerName} · ${order.scheduled}`,
    heading: "New paid order",
    blocks: [{ type: "facts", rows: [{ label: "Customer", value: order.customerName }] }, ...orderBlocks(order), { type: "button", label: "Open in dashboard", url: adminUrl }],
  }),

  "staff-payment-review": ({ orderNumber, reference, reason, adminUrl }) => ({
    subject: `Payment needs review: order ${orderNumber}`,
    preheader: reason,
    heading: "A payment needs your attention",
    blocks: [
      {
        type: "facts",
        rows: [
          { label: "Order", value: orderNumber },
          { label: "Payment reference", value: reference },
          { label: "Why", value: reason },
        ],
      },
      { type: "button", label: "Review payment", url: adminUrl },
    ],
  }),

  "staff-new-inquiry": ({ reference, name, eventType, eventDate, adminUrl }) => ({
    subject: `New custom cake request ${reference}`,
    preheader: `${name} · ${eventType} · ${eventDate}`,
    heading: "New custom cake request",
    blocks: [
      {
        type: "facts",
        rows: [
          { label: "Reference", value: reference },
          { label: "Customer", value: name },
          { label: "Event", value: eventType },
          { label: "Date", value: eventDate },
        ],
      },
      { type: "button", label: "Open request", url: adminUrl },
    ],
  }),

  "staff-quotation-response": ({ quoteNumber, name, accepted, reason, adminUrl }) => ({
    subject: `Quotation ${quoteNumber} ${accepted ? "accepted" : "declined"}`,
    preheader: `${name} has ${accepted ? "accepted" : "declined"} the quotation.`,
    heading: accepted ? "Quotation accepted" : "Quotation declined",
    blocks: [
      { type: "text", text: `${name} has ${accepted ? "accepted" : "declined"} quotation ${quoteNumber}.${reason ? `\n\nReason given: ${reason}` : ""}` },
      { type: "button", label: "Open in dashboard", url: adminUrl },
    ],
  }),

  "staff-contact-message": ({ name, email, phone, subject, message, adminUrl }) => ({
    subject: `Website message from ${name}`,
    preheader: subject || message.slice(0, 100),
    heading: "New message from the website",
    blocks: [
      {
        type: "facts",
        rows: [
          { label: "From", value: name },
          { label: "Email", value: email },
          ...(phone ? [{ label: "Phone", value: phone }] : []),
          ...(subject ? [{ label: "Subject", value: subject }] : []),
        ],
      },
      { type: "quote", text: message },
      { type: "button", label: "Open messages", url: adminUrl },
    ],
  }),

  "staff-low-stock": ({ items, adminUrl }) => ({
    subject: `Low stock: ${items.length} item${items.length === 1 ? "" : "s"}`,
    preheader: items
      .slice(0, 3)
      .map((item) => item.name)
      .join(", "),
    heading: "Items running low",
    blocks: [
      { type: "facts", rows: items.map((item) => ({ label: item.name, value: item.detail })) },
      { type: "button", label: "Open inventory", url: adminUrl },
    ],
  }),

  "staff-system-alert": ({ title, detail, adminUrl }) => ({
    subject: `Attention needed: ${title}`,
    preheader: detail.slice(0, 110),
    heading: title,
    blocks: [
      { type: "text", text: detail },
      { type: "button", label: "Open dashboard", url: adminUrl },
    ],
  }),
};
