"use server";

import { z } from "zod";
import { action } from "@/server/action";
import { env } from "@/server/env";
import { drainAfterResponse } from "@/server/outbox/dispatch";
import { emailEvent, enqueueNow, staffEmailEvent } from "@/server/outbox/enqueue";
import { RATE_LIMITS } from "@/server/rate-limit";
import { createContactMessage, subscribeToNewsletter, unsubscribePath } from "@/modules/content";
import { contactMessageSubmissionSchema } from "@/modules/content/types";

/** Public content actions: newsletter sign-up and the contact form. Both are rate-limited. */

export const subscribe = action(
  { name: "newsletter.subscribe", access: "public", input: z.object({ email: z.email("Enter a valid email address").max(120), source: z.string().max(40).default("site") }), rateLimit: RATE_LIMITS.newsletter },
  async ({ input }) => {
    const email = input.email.trim().toLowerCase();
    const { isNew } = await subscribeToNewsletter(email, input.source);
    if (isNew) {
      await enqueueNow([
        emailEvent("newsletter-welcome", email, { unsubscribeUrl: `${env.NEXT_PUBLIC_SITE_URL}${unsubscribePath(email)}` }, { aggregateType: "newsletter", aggregateId: email, dedupeKey: `email.newsletter_welcome:${email}:${Date.now()}` }),
      ]);
      drainAfterResponse(email);
    }
    // The same answer either way, so the form cannot be used to test whether an address is subscribed.
    return { subscribed: true };
  },
);

export const sendContactMessage = action({ name: "contact.send", access: "public", input: contactMessageSubmissionSchema, rateLimit: RATE_LIMITS.contactForm }, async ({ input }) => {
  const message = await createContactMessage(input);
  // A filled honeypot is silently accepted and dropped.
  if (!message) return { sent: true };
  await enqueueNow([
    emailEvent("contact-received", message.email, { name: message.name }, { aggregateType: "contact", aggregateId: message.id, dedupeKey: `email.contact_received:${message.id}` }),
    staffEmailEvent(
      "staff-contact-message",
      { name: message.name, email: message.email, phone: message.phone, subject: message.subject, message: message.message, adminUrl: `${env.NEXT_PUBLIC_SITE_URL}/admin/messages` },
      { aggregateType: "contact", aggregateId: message.id, dedupeKey: `staff.contact_message:${message.id}` },
    ),
  ]);
  drainAfterResponse(message.id);
  return { sent: true };
});
