"use client";

import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useTransition } from "react";
import { useFieldArray, useWatch } from "react-hook-form";
import { compareDateKeys } from "@/lib/dates";
import { formatMoney, percentOf } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { QuotationInput } from "@/modules/custom-orders/types";
import { saveQuotation } from "@/modules/custom-orders/actions";
import { useUnsavedChangesGuard } from "@/components/admin/catalog/shared";
import { previewQuotation, quotationFormSchema, type QuotationFormValues, type QuotationTax } from "@/components/admin/custom-orders/quotation-form";
import { SelectField, TextField, TextareaField } from "@/components/forms/field";
import { FormRootError, applyActionErrors, useZodForm } from "@/components/forms/form";
import { MoneyField } from "@/components/forms/money-input";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toaster";

const MAX_LINES = 30;

const METHOD_OPTIONS = [
  { value: "PICKUP", label: "Pickup from the bakery" },
  { value: "DELIVERY", label: "Delivery" },
];

/** The builder's rules plus the ones that depend on today's date in Lagos. */
function schemaFor(today: string) {
  return quotationFormSchema.superRefine((value, ctx) => {
    if (compareDateKeys(value.validUntil, today) < 0) ctx.addIssue({ code: "custom", path: ["validUntil"], message: "Choose today or a later date." });
    if (compareDateKeys(value.eventDate, today) < 0) ctx.addIssue({ code: "custom", path: ["eventDate"], message: "That date has passed. Check the event date." });
    else if (compareDateKeys(value.validUntil, value.eventDate) > 0) ctx.addIssue({ code: "custom", path: ["validUntil"], message: "Keep the offer open no later than the event date." });
  });
}

function FigureRow({ label, value, strong, muted }: { label: string; value: string; strong?: boolean; muted?: boolean }) {
  return (
    <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-4">
      <dt className={cn(strong ? "font-semibold text-espresso" : "text-cocoa", muted && "text-muted")}>{label}</dt>
      <dd className={`price-figures ${cn("ml-auto whitespace-nowrap text-espresso", strong && "text-base")}`}>{value}</dd>
    </div>
  );
}

export interface QuotationBuilderProps {
  inquiryId: string;
  /** The saved quotation's values, or a first draft made from the request. */
  defaults: QuotationInput;
  tax: QuotationTax;
  /** The usual deposit, as a percentage of the total (payment settings). */
  depositPercent: number;
  /** "YYYY-MM-DD" in Lagos. */
  today: string;
  /** What saving does, for the button and the confirmation. */
  mode: "new" | "draft" | "revise";
  /** Closes the builder without saving. Not offered for a first quotation. */
  onCancel?: () => void;
}

/**
 * Builds or edits the quotation for a request: free-text lines, charges, deposit, dates and notes.
 * Saving stores a draft; the figures shown afterwards are the server's. The preview here is worked
 * out the same way (`previewQuotation`) so staff see the total before saving.
 */
export function QuotationBuilder({ inquiryId, defaults, tax, depositPercent, today, mode, onCancel }: QuotationBuilderProps) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const schema = useMemo(() => schemaFor(today), [today]);
  const form = useZodForm(schema, { defaultValues: defaults });
  const lines = useFieldArray({ control: form.control, name: "items" });
  const allow = useUnsavedChangesGuard(form.formState.isDirty);

  const [items, discount, deliveryFee, depositAmount, method] = useWatch({ control: form.control, name: ["items", "discount", "deliveryFee", "depositAmount", "fulfilmentMethod"] });
  const preview = previewQuotation({ items, discount, deliveryFee, depositAmount }, tax);
  const suggestedDeposit = Math.min(percentOf(preview.total, depositPercent), preview.beforeTax);
  const itemsError = form.formState.errors.items?.root?.message ?? form.formState.errors.items?.message;

  const setDeposit = (amount: number) => form.setValue("depositAmount", amount, { shouldDirty: true, shouldValidate: true });

  const submit = form.handleSubmit((values: QuotationFormValues) =>
    new Promise<void>((resolve) => {
      start(async () => {
        try {
          const result = await saveQuotation({ ...values, inquiryId });
          if (!result.ok) {
            applyActionErrors(form, result);
            toast.error(result.message);
            return;
          }
          allow.current = true;
          toast.success(mode === "new" ? `Draft ${result.data.quoteNumber} saved. Check the figures, then send it.` : "Draft saved. Check the figures, then send it.");
          router.refresh();
        } catch {
          form.setError("root", { type: "server", message: "We could not reach the server. Check your connection and try again." });
        } finally {
          resolve();
        }
      });
    }),
  );

  return (
    <form onSubmit={submit} noValidate className="grid min-w-0 gap-6">
      {/* ── Lines ── */}
      <fieldset className="min-w-0">
        <legend className="font-semibold text-espresso">What you will make</legend>
        <p className="mt-1 text-sm text-muted">Each line is shown to the customer as written, with its quantity and price.</p>
        <ol className="mt-4 grid min-w-0 gap-3">
          {lines.fields.map((field, index) => {
            const line = items?.[index];
            const lineTotal = typeof line?.quantity === "number" && typeof line?.unitPrice === "number" && line.quantity > 0 ? line.quantity * line.unitPrice : 0;
            return (
              <li key={field.id} className="min-w-0 rounded-control border border-line bg-ivory/60 p-3 sm:p-4">
                <div role="group" aria-labelledby={`line-${field.id}`} className="grid min-w-0 gap-3">
                  <div className="flex min-w-0 items-center justify-between gap-2">
                    <p id={`line-${field.id}`} className="text-sm font-semibold text-espresso">
                      Line {index + 1}
                    </p>
                    <Button variant="ghost" size="icon" aria-label={`Remove line ${index + 1}`} disabled={lines.fields.length === 1 || pending} onClick={() => lines.remove(index)}>
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </div>
                  <TextareaField form={form} name={`items.${index}.description`} label="Description" rows={2} maxLength={300} required placeholder="For example: three-tier red velvet cake, serves 120" />
                  <div className="grid min-w-0 gap-3 xs:grid-cols-[minmax(0,8rem)_minmax(0,1fr)]">
                    <TextField form={form} name={`items.${index}.quantity`} label="Quantity" type="number" inputMode="numeric" min={1} max={10000} step={1} required />
                    <MoneyField form={form} name={`items.${index}.unitPrice`} label="Price each" required />
                  </div>
                  <p className="flex min-w-0 flex-wrap justify-between gap-x-3 text-sm text-cocoa">
                    <span>Line total</span>
                    <span className="price-figures text-espresso">{formatMoney(lineTotal)}</span>
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
        {itemsError ? (
          <p role="alert" className="mt-2 text-sm font-medium text-danger">
            {itemsError}
          </p>
        ) : null}
        <div className="mt-3 flex min-w-0 flex-col 2xs:flex-row">
          {/* A new line starts with an empty price (null), which the form asks staff to fill in. */}
          <Button variant="secondary" disabled={lines.fields.length >= MAX_LINES || pending} onClick={() => lines.append({ description: "", quantity: 1, unitPrice: null as unknown as number }, { shouldFocus: true })}>
            <Plus aria-hidden="true" />
            Add a line
          </Button>
        </div>
      </fieldset>

      {/* ── Charges and deposit ── */}
      <fieldset className="min-w-0">
        <legend className="font-semibold text-espresso">Charges and deposit</legend>
        <div className="mt-4 grid min-w-0 gap-4">
          <div className="grid min-w-0 gap-4 sm:grid-cols-2">
            <MoneyField form={form} name="deliveryFee" label="Delivery fee" hint="0 for pickup or free delivery." />
            <MoneyField form={form} name="discount" label="Discount" hint="Taken off the subtotal." />
          </div>

          <div className="min-w-0 rounded-control bg-ivory-deep px-4 py-3">
            <h3 className="text-sm font-semibold text-espresso">Preview</h3>
            <dl className="mt-2 grid min-w-0 gap-1.5 text-sm">
              <FigureRow label="Subtotal" value={formatMoney(preview.subtotal)} />
              {preview.discount > 0 ? <FigureRow label="Discount" value={`−${formatMoney(preview.discount)}`} /> : null}
              <FigureRow label="Delivery" value={preview.deliveryFee > 0 ? formatMoney(preview.deliveryFee) : "None"} />
              {tax.mode === "exclusive" && tax.ratePercent > 0 ? <FigureRow label={`${tax.label} (${tax.ratePercent}%)`} value={formatMoney(preview.tax)} /> : null}
              <div className="mt-1 border-t border-line-strong pt-1.5">
                <FigureRow label="Total" value={formatMoney(preview.total)} strong />
              </div>
              <FigureRow label="Deposit to confirm" value={formatMoney(preview.deposit)} />
              <FigureRow label="Balance, paid later" value={formatMoney(Math.max(0, preview.balance))} muted />
            </dl>
            <p className="mt-2 text-xs text-muted">
              {tax.mode === "inclusive" ? `Prices include ${tax.label}. ` : ""}Worked out the same way the server does. Once you save, this panel shows the server's own figures.
            </p>
          </div>

          <div className="grid min-w-0 gap-2">
            <MoneyField form={form} name="depositAmount" label="Deposit" required hint="What the customer pays to confirm. Enter the full total to ask for full payment upfront." />
            <div className="flex min-w-0 flex-col gap-2 2xs:flex-row 2xs:flex-wrap">
              <Button variant="soft" size="sm" className="min-h-11" disabled={preview.total <= 0 || pending} onClick={() => setDeposit(suggestedDeposit)}>
                Use {depositPercent}% ({formatMoney(suggestedDeposit)})
              </Button>
              {preview.tax === 0 ? (
                <Button variant="soft" size="sm" className="min-h-11" disabled={preview.total <= 0 || pending} onClick={() => setDeposit(preview.total)}>
                  Full amount
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      </fieldset>

      {/* ── When and how ── */}
      <fieldset className="min-w-0">
        <legend className="font-semibold text-espresso">Event and fulfilment</legend>
        <div className="mt-4 grid min-w-0 gap-4">
          <div className="grid min-w-0 gap-4 sm:grid-cols-2">
            <TextField form={form} name="eventDate" label="Event date" type="date" min={today} required />
            <TextField form={form} name="eventTime" label="Time" type="time" optional hint="Leave empty if not agreed." />
          </div>
          <SelectField form={form} name="fulfilmentMethod" label="Delivery or pickup" options={METHOD_OPTIONS} required />
          <TextareaField
            form={form}
            name="fulfilmentNote"
            label={method === "DELIVERY" ? "Delivery address or area" : "Collection arrangement"}
            rows={2}
            maxLength={600}
            optional
            hint="Shown on the quotation and copied to the order."
          />
          <TextField form={form} name="validUntil" label="Open until" type="date" min={today} required hint="The last day the customer can accept. Keep it before the event." />
        </div>
      </fieldset>

      {/* ── Notes ── */}
      <fieldset className="min-w-0">
        <legend className="font-semibold text-espresso">Notes</legend>
        <div className="mt-4 grid min-w-0 gap-4">
          <TextareaField form={form} name="customerNote" label="Note to the customer" rows={3} maxLength={2000} optional hint="Shown on the quotation and in the email." />
          <TextareaField form={form} name="internalNote" label="Internal note" rows={2} maxLength={2000} optional hint="Staff only. Never shown to the customer." />
        </div>
      </fieldset>

      <FormRootError form={form} />

      <div className="flex min-w-0 flex-col gap-2 2xs:flex-row 2xs:flex-wrap">
        <Button type="submit" loading={pending}>
          Save draft
        </Button>
        {onCancel ? (
          <Button
            variant="ghost"
            disabled={pending}
            onClick={() => {
              form.reset(defaults);
              onCancel();
            }}
          >
            Cancel
          </Button>
        ) : null}
      </div>
    </form>
  );
}
