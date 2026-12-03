"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { lookupOrder } from "@/modules/orders/actions";
import { orderLookupSchema } from "@/modules/account/types";
import { TextField } from "@/components/forms/field";
import { FormRootError, applyActionErrors, useZodForm } from "@/components/forms/form";
import { SubmitButton } from "@/components/forms/submit-button";

/**
 * "Track an order" for visitors: the order number plus the email or phone used at checkout.
 * A match opens the order's private tracking link; every miss gets the same message from the
 * server, so the form cannot be used to find out which order numbers exist.
 */
export function TrackOrderForm({ defaultOrderNumber = "" }: { defaultOrderNumber?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const form = useZodForm(orderLookupSchema, { defaultValues: { orderNumber: defaultOrderNumber, contact: "" } });

  const onSubmit = form.handleSubmit((values) => {
    start(async () => {
      const result = await lookupOrder(values);
      if (!result.ok) {
        applyActionErrors(form, result);
        return;
      }
      router.push(result.data.path);
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex min-w-0 flex-col gap-4" aria-label="Find your order">
      <TextField
        form={form}
        name="orderNumber"
        label="Order number"
        required
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        placeholder="JC-261201-48271"
        hint="It is in your order confirmation email."
        inputClassName="uppercase placeholder:normal-case"
      />
      <TextField
        form={form}
        name="contact"
        label="Email address or phone number"
        required
        autoComplete="email"
        spellCheck={false}
        hint="The one you gave at checkout."
      />
      <FormRootError form={form} />
      <SubmitButton pending={pending} size="lg" className="w-full 2xs:w-auto 2xs:self-start">
        <Search aria-hidden />
        Find my order
      </SubmitButton>
    </form>
  );
}
