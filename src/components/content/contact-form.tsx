"use client";

import { CircleCheck } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import type { ActionFail } from "@/lib/result";
import { sendContactMessage } from "@/modules/content/actions";
import { contactMessageInputSchema } from "@/modules/content/types";
import { FormGrid, TextField, TextareaField } from "@/components/forms/field";
import { FormRootError, applyActionErrors, useZodForm } from "@/components/forms/form";
import { PillButton } from "@/components/noir/pill-button";

const EMPTY = { name: "", email: "", phone: "", subject: "", message: "", company: "" };

function rateLimitMessage(result: ActionFail): string {
  const seconds = Number(result.details?.retryAfterSeconds ?? 0);
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return `You have sent several messages in a short time. Please wait about ${minutes} ${minutes === 1 ? "minute" : "minutes"} and try again.`;
}

/**
 * The contact form. Validates in the browser with the same schema the server uses, sends through
 * `sendContactMessage`, and replaces itself with a confirmation once the message is stored.
 */
export function ContactForm() {
  const form = useZodForm(contactMessageInputSchema, { defaultValues: EMPTY });
  const [pending, start] = useTransition();
  const [sent, setSent] = useState<{ name: string; email: string } | null>(null);
  const confirmation = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (sent) confirmation.current?.focus();
  }, [sent]);

  const onSubmit = form.handleSubmit(
    (values) => {
      start(async () => {
        const result = await sendContactMessage(values);
        if (!result.ok) {
          if (result.code === "rate_limited") form.setError("root", { type: "server", message: rateLimitMessage(result) });
          else applyActionErrors(form, result);
          return;
        }
        setSent({ name: values.name, email: values.email });
        form.reset(EMPTY);
      });
    },
    (errors) => {
      // The hidden anti-spam field is only ever filled by software (or an over-eager autofill).
      if (errors.company) form.setError("root", { type: "validation", message: "Something filled in a hidden field on this form. Please reload the page and try again." });
    },
  );

  if (sent) {
    const firstName = sent.name.trim().split(/\s+/)[0] ?? sent.name;
    return (
      <div ref={confirmation} tabIndex={-1} role="status" className="flex flex-col items-start gap-5 rounded-xl border border-success/25 bg-success-soft p-5 outline-none 2xs:p-6">
        <CircleCheck aria-hidden="true" strokeWidth={1.5} className="size-8 text-success" />
        <div className="flex min-w-0 flex-col gap-3">
          <p className="text-item-title break-anywhere text-fg">Thank you, {firstName}</p>
          <p className="break-anywhere text-fg-80">
            Your message is with us. We will reply to <span className="font-medium text-fg">{sent.email}</span> as soon as we can.
          </p>
        </div>
        <PillButton variant="outline" onClick={() => setSent(null)}>
          Send another message
        </PillButton>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={onSubmit} aria-describedby="contact-form-note" className="flex min-w-0 flex-col gap-6">
      <FormRootError form={form} />
      <FormGrid>
        <TextField form={form} name="name" label="Your name" autoComplete="name" required maxLength={80} />
        <TextField form={form} name="email" label="Email address" type="email" inputMode="email" autoComplete="email" required maxLength={120} />
        <TextField form={form} name="phone" label="Phone number" type="tel" inputMode="tel" autoComplete="tel" optional maxLength={20} hint="If you would like us to call you back." />
        <TextField form={form} name="subject" label="Subject" optional maxLength={120} />
        <TextareaField form={form} name="message" label="Message" required rows={6} maxLength={3000} className="sm:col-span-2" inputClassName="min-h-40" hint="Order numbers, dates and the occasion help us reply quickly." />
      </FormGrid>

      {/* Anti-spam field: hidden from people and assistive technology, left empty by real visitors. */}
      <div aria-hidden="true" className="sr-only">
        <label htmlFor="contact-company">Company</label>
        <input id="contact-company" type="text" tabIndex={-1} autoComplete="off" {...form.register("company")} />
      </div>

      <div className="flex flex-col gap-4 xs:flex-row xs:items-center xs:justify-between">
        <p id="contact-form-note" className="text-sm text-fg-60">
          Fields marked <span aria-hidden="true" className="text-danger">*</span>
          <span className="sr-only">with an asterisk</span> are required.
        </p>
        <PillButton type="submit" disabled={pending} aria-busy={pending || undefined}>
          {pending ? "Sending your message" : "Send message"}
        </PillButton>
      </div>
    </form>
  );
}
