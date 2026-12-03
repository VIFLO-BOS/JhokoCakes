"use client";

import { Ellipsis, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { ConfirmDialog } from "@/components/data/confirm-dialog";
import { ErrorState } from "@/components/data/error-state";
import { CheckboxField, ControlledField, Field, FieldGroup, FormGrid, SelectField, SwitchField, TextField, TextareaField, fieldAria } from "@/components/forms/field";
import { FormRootError, applyActionErrors, useZodForm } from "@/components/forms/form";
import { MoneyField, MoneyInput } from "@/components/forms/money-input";
import { PasswordInput } from "@/components/forms/password-input";
import { QuantityStepper } from "@/components/forms/quantity-stepper";
import { SubmitButton } from "@/components/forms/submit-button";
import { TagInput } from "@/components/forms/tag-input";
import { TimeInput } from "@/components/forms/time-input";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toaster";
import { formatMinutes } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { fail } from "@/lib/result";

const FLAVOURS = [
  { value: "vanilla", label: "Vanilla bean" },
  { value: "red-velvet", label: "Red velvet" },
  { value: "chocolate", label: "Dark chocolate" },
  { value: "coconut", label: "Toasted coconut" },
];

const cakeOrderSchema = z.object({
  name: z.string().trim().min(2, "Tell us who the cake is for"),
  email: z.email("Enter a valid email address"),
  servings: z.number("Enter how many guests the cake should serve").int("Use a whole number").min(6, "Our smallest cake serves 6").max(500, "For more than 500 guests, please send an enquiry"),
  flavour: z.string().min(1, "Choose a sponge flavour"),
  budget: z.number("Enter your budget").int().min(1_500_000, "Celebration cakes start at ₦15,000"),
  inscription: z.string().trim().max(40, "Keep the inscription to 40 characters"),
  occasions: z.array(z.string().max(20, "Keep each tag to 20 characters")).min(1, "Add at least one occasion").max(4),
  collectAt: z.number().int().min(9 * 60, "We open at 9:00 AM").max(18 * 60, "Collections end at 6:00 PM"),
  boxes: z.number().int().min(1).max(12),
  password: z.string().min(8, "Use at least 8 characters"),
  giftWrap: z.boolean(),
  terms: z.boolean().refine((accepted) => accepted, "Please accept the order terms"),
});

/** Every bound field component in one working form, plus server errors applied with `applyActionErrors`. */
export function FormDemo() {
  const form = useZodForm(cakeOrderSchema, {
    defaultValues: {
      name: "",
      email: "",
      servings: 24,
      flavour: "",
      inscription: "",
      occasions: ["Birthday"],
      collectAt: 14 * 60,
      boxes: 1,
      password: "",
      giftWrap: false,
      terms: false,
    },
  });

  const submit = form.handleSubmit((values) => {
    toast.success("Order details look good", {
      description: `${values.servings} guests, ${formatMoney(values.budget)} budget, collection at ${formatMinutes(values.collectAt)}.`,
    });
  });

  const simulateServerErrors = () => {
    applyActionErrors(
      form,
      fail("validation", "Please check the highlighted fields.", {
        fieldErrors: {
          email: ["An account already uses this email address."],
          _form: ["We could not save the order just now."],
        },
      }),
    );
  };

  return (
    <form onSubmit={submit} noValidate className="grid min-w-0 gap-6">
      <FormRootError form={form} />

      <FormGrid>
        <TextField form={form} name="name" label="Recipient's name" autoComplete="name" required />
        <TextField form={form} name="email" label="Email address" type="email" inputMode="email" autoComplete="email" required hint="We send the order confirmation here." />
        <TextField form={form} name="servings" label="Guests" type="number" inputMode="numeric" required />
        <SelectField form={form} name="flavour" label="Sponge flavour" options={FLAVOURS} placeholder="Choose a flavour" required />
        <MoneyField form={form} name="budget" label="Budget" placeholder="25,000" required hint="Amounts are in naira." />
        <ControlledField form={form} name="collectAt" label="Collection time" hint="Between 9:00 AM and 6:00 PM.">
          {({ field, id, aria }) => <TimeInput id={id} value={field.value} onChange={field.onChange} onBlur={field.onBlur} {...aria} />}
        </ControlledField>
        <TextareaField form={form} name="inscription" label="Inscription" optional placeholder="Happy birthday, Kemi" className="sm:col-span-2" />
        <ControlledField form={form} name="occasions" label="Occasions" hint="Press Enter or comma to add. Up to four." className="sm:col-span-2">
          {({ field, id, aria, invalid }) => (
            <TagInput id={id} value={field.value} onChange={field.onChange} onBlur={field.onBlur} max={4} placeholder="Wedding, anniversary…" ariaInvalid={invalid} ariaDescribedBy={aria["aria-describedby"]} />
          )}
        </ControlledField>
        <ControlledField form={form} name="boxes" label="Gift boxes">
          {({ field, id }) => <QuantityStepper id={id} value={field.value} onChange={field.onChange} max={12} label="Gift boxes" />}
        </ControlledField>
        <ControlledField form={form} name="password" label="Account password" required>
          {({ field, id, aria }) => <PasswordInput id={id} autoComplete="new-password" {...aria} {...field} />}
        </ControlledField>
      </FormGrid>

      <div className="grid min-w-0 gap-2">
        <SwitchField form={form} name="giftWrap" label="Gift wrap the box" hint="Ribbon and a handwritten card." />
        <CheckboxField form={form} name="terms" label="I accept the order terms" hint="Custom cakes need 72 hours' notice." />
      </div>

      <div className="flex min-w-0 flex-col gap-2 xs:flex-row xs:flex-wrap">
        <SubmitButton pending={form.formState.isSubmitting}>Check the order</SubmitButton>
        <Button variant="secondary" onClick={simulateServerErrors}>
          Apply server errors
        </Button>
        <Button variant="ghost" onClick={() => form.reset()}>
          Reset
        </Button>
      </div>
    </form>
  );
}

/** The form inputs used on their own, without React Hook Form. */
export function InputsDemo() {
  const [price, setPrice] = useState<number | null>(2_500_000);
  const [quantity, setQuantity] = useState(2);
  const [dozens, setDozens] = useState(12);
  const [tags, setTags] = useState(["Bestseller", "Nut free"]);
  const [opensAt, setOpensAt] = useState(9 * 60);
  const [method, setMethod] = useState("delivery");
  const priceHint = price === null ? "Enter an amount, e.g. 25,000.50" : `Stored as ${price.toLocaleString("en-NG")} kobo (${formatMoney(price)}).`;

  return (
    <div className="grid min-w-0 gap-6">
      <FormGrid>
        <Field label="Price" htmlFor="demo-price" hint={priceHint}>
          <MoneyInput id="demo-price" value={price} onChange={setPrice} ariaDescribedBy={fieldAria("demo-price", { hint: priceHint })["aria-describedby"]} />
        </Field>
        <Field label="Opens at" htmlFor="demo-opens" hint={`Shown to customers as ${formatMinutes(opensAt)}.`}>
          <TimeInput id="demo-opens" value={opensAt} onChange={setOpensAt} {...fieldAria("demo-opens", { hint: true })} />
        </Field>
        <Field label="Product tags" htmlFor="demo-tags" className="sm:col-span-2">
          <TagInput id="demo-tags" value={tags} onChange={setTags} max={6} placeholder="Add a tag" />
        </Field>
        <Field label="Staff password" htmlFor="demo-password">
          <PasswordInput id="demo-password" autoComplete="off" defaultValue="buttercream" />
        </Field>
        <Field label="Password (disabled)" htmlFor="demo-password-disabled">
          <PasswordInput id="demo-password-disabled" autoComplete="off" disabled />
        </Field>
      </FormGrid>

      <div className="flex min-w-0 flex-wrap items-end gap-x-8 gap-y-4">
        <div className="grid gap-1.5">
          <span className="text-sm font-medium">Cakes ({quantity})</span>
          <QuantityStepper value={quantity} onChange={setQuantity} max={10} label="Cakes" />
        </div>
        <div className="grid gap-1.5">
          <span className="text-sm font-medium">Cupcakes, by the dozen ({dozens})</span>
          <QuantityStepper value={dozens} onChange={setDozens} min={12} max={120} step={12} size="sm" label="Cupcakes" />
        </div>
        <div className="grid gap-1.5">
          <span className="text-sm font-medium">Sold out</span>
          <QuantityStepper value={1} onChange={() => undefined} disabled label="Sold-out item" />
        </div>
      </div>

      <FieldGroup legend="How should we get it to you?" description="Delivery fees are calculated at checkout.">
        <RadioGroup value={method} onValueChange={setMethod} aria-label="Fulfilment method">
          <div className="flex min-w-0 items-start gap-3">
            <RadioGroupItem value="delivery" id="demo-delivery" />
            <Label htmlFor="demo-delivery" className="leading-5">
              Deliver it to my address
            </Label>
          </div>
          <div className="flex min-w-0 items-start gap-3">
            <RadioGroupItem value="pickup" id="demo-pickup" />
            <Label htmlFor="demo-pickup" className="leading-5">
              I will collect it from the bakery
            </Label>
          </div>
          <div className="flex min-w-0 items-start gap-3">
            <RadioGroupItem value="courier" id="demo-courier" disabled />
            <Label htmlFor="demo-courier" className="leading-5 text-muted">
              Courier to another city (not available yet)
            </Label>
          </div>
        </RadioGroup>
      </FieldGroup>
    </div>
  );
}

export function ToastDemo() {
  return (
    <div className="flex min-w-0 flex-col gap-2 2xs:flex-row 2xs:flex-wrap">
      <Button variant="soft" onClick={() => toast.success("Added to your cart", { description: "Red velvet celebration cake, 8 inch." })}>
        Success
      </Button>
      <Button variant="soft" onClick={() => toast.error("Payment was not completed", { description: "Your card was not charged. Please try again." })}>
        Error
      </Button>
      <Button variant="soft" onClick={() => toast.warning("Only 2 left for Saturday")}>
        Warning
      </Button>
      <Button variant="soft" onClick={() => toast.info("Orders for tomorrow close at 4:00 PM")}>
        Info
      </Button>
      <Button
        variant="soft"
        onClick={() =>
          toast("Meat pie tray removed", {
            action: { label: "Undo", onClick: () => toast.success("Meat pie tray restored") },
          })
        }
      >
        With action
      </Button>
    </div>
  );
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

export function ConfirmDemo() {
  const [reason, setReason] = useState("");

  return (
    <div className="flex min-w-0 flex-col gap-2 2xs:flex-row 2xs:flex-wrap">
      <ConfirmDialog
        trigger={<Button variant="secondary">Publish product</Button>}
        title="Publish this product?"
        description="Coconut layer cake will appear in the shop straight away."
        confirmLabel="Publish"
        onConfirm={async () => {
          await wait(900);
          toast.success("Coconut layer cake is now in the shop");
        }}
      />
      <ConfirmDialog
        trigger={<Button variant="destructive">Cancel order</Button>}
        tone="danger"
        title="Cancel order JC-20418?"
        description="The customer is told by email and any payment is refunded to their card."
        confirmLabel="Cancel order"
        cancelLabel="Keep order"
        onConfirm={async () => {
          await wait(900);
          if (reason.trim().length < 5) {
            toast.error("Add a short reason for the customer");
            return false;
          }
          toast.success("Order JC-20418 cancelled");
          setReason("");
        }}
      >
        <Field label="Reason shown to the customer" htmlFor="demo-cancel-reason" required>
          <Textarea id="demo-cancel-reason" aria-required="true" value={reason} onChange={(event) => setReason(event.target.value)} />
        </Field>
      </ConfirmDialog>
    </div>
  );
}

export function MenuDemo() {
  const [showArchived, setShowArchived] = useState(false);
  const [showDrafts, setShowDrafts] = useState(true);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="secondary" size="icon" aria-label="Product actions">
          <Ellipsis aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuLabel>Chocolate fudge cake</DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => toast.info("Opening the editor")}>
          <Pencil aria-hidden="true" />
          Edit product
        </DropdownMenuItem>
        <DropdownMenuItem disabled>Duplicate (needs a published product)</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Show in this list</DropdownMenuLabel>
        <DropdownMenuCheckboxItem checked={showDrafts} onCheckedChange={setShowDrafts} onSelect={(event) => event.preventDefault()}>
          Drafts
        </DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem checked={showArchived} onCheckedChange={setShowArchived} onSelect={(event) => event.preventDefault()}>
          Archived
        </DropdownMenuCheckboxItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem tone="danger" onSelect={() => toast.error("Chocolate fudge cake archived")}>
          <Trash2 aria-hidden="true" />
          Archive product
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function LoadingButtonDemo() {
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    await wait(1500);
    setSaving(false);
    toast.success("Delivery zones saved");
  };

  return (
    <Button loading={saving} onClick={save}>
      Save delivery zones
    </Button>
  );
}

export function ErrorStateDemo() {
  const [attempts, setAttempts] = useState(0);

  return (
    <ErrorState
      title="We could not load your orders"
      description={attempts === 0 ? "Check your connection and try again." : `Tried again ${attempts} ${attempts === 1 ? "time" : "times"}. Still no luck.`}
      retry={() => setAttempts((count) => count + 1)}
    />
  );
}
