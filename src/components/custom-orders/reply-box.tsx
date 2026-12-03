"use client";

import { Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { z } from "zod";
import { TextareaField } from "@/components/forms/field";
import { FormRootError, applyActionErrors, useZodForm } from "@/components/forms/form";
import { SubmitButton } from "@/components/forms/submit-button";
import { toast } from "@/components/ui/toaster";
import { sendCustomerMessage, sendStaffMessage } from "@/modules/custom-orders/actions";

const replySchema = z.object({
  body: z.string().trim().min(1, "Write a message first.").max(3000, "Keep your message under 3,000 characters."),
});

export interface ReplyBoxProps {
  inquiryId: string;
  /** Who is writing. Staff replies are emailed to the customer; customer replies to the team. */
  as: "customer" | "staff";
  /** The private link token, for customers who are not signed in. */
  token?: string | null;
  customerName?: string;
}

export function ReplyBox({ inquiryId, as, token = null, customerName }: ReplyBoxProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const form = useZodForm(replySchema, { defaultValues: { body: "" } });

  const onSubmit = form.handleSubmit((values) => {
    startTransition(async () => {
      const result = as === "staff" ? await sendStaffMessage({ id: inquiryId, body: values.body }) : await sendCustomerMessage({ id: inquiryId, token, body: values.body });
      if (!result.ok) {
        applyActionErrors(form, result);
        toast.error(result.message);
        return;
      }
      form.reset({ body: "" });
      toast.success(as === "staff" ? "Message sent to the customer" : "Message sent");
      router.refresh();
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex min-w-0 flex-col gap-3">
      <TextareaField
        form={form}
        name="body"
        label={as === "staff" ? "Reply to the customer" : "Your message"}
        hint={as === "staff" ? `${customerName ?? "The customer"} gets this by email, with a link back to this conversation.` : "We get an email and reply here. You will get an email when we do."}
        rows={4}
        maxLength={3000}
        placeholder={as === "staff" ? "Ask a question or share an update" : "Ask a question or add a detail"}
      />
      <FormRootError form={form} />
      <div className="flex flex-col 2xs:flex-row 2xs:justify-end">
        <SubmitButton pending={pending}>
          <Send aria-hidden="true" />
          Send message
        </SubmitButton>
      </div>
    </form>
  );
}
