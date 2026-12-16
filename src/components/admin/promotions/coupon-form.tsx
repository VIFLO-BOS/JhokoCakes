"use client";

import { useRouter } from "next/navigation";
import { useId } from "react";
import { Controller, useWatch } from "react-hook-form";
import { z } from "zod";
import { dateKeyAt, instantOf, isDateKey, minutesOfDayAt, minutesToTimeInput, parseTimeOfDay } from "@/lib/dates";
import { MAX_AMOUNT_KOBO } from "@/lib/money";
import type { ActionFail } from "@/lib/result";
import { cn } from "@/lib/utils";
import { COUPON_TYPES, COUPON_TYPE_LABELS, type CouponInput, type CouponRecord, type CouponTypeValue } from "@/modules/promotions/types";
import { saveCouponAction } from "@/modules/promotions/actions";
import { MoneyField } from "@/components/forms/money-input";
import { FormGrid, SwitchField, TextField } from "@/components/forms/field";
import { FormRootError, applyActionErrors, useZodForm } from "@/components/forms/form";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Panel } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/toaster";
import { FormSection, useAction, useUnsavedChangesGuard } from "@/components/admin/catalog/shared";
import { ProductPicker, type PickerProduct } from "@/components/admin/catalog/product-picker";

const LAST_MINUTE = 23 * 60 + 59;

const TYPE_HINTS: Record<CouponTypeValue, string> = {
  PERCENT: "A whole-number percentage of the items it applies to, with an optional cap.",
  FIXED: "A set amount off the items it applies to, never more than their total.",
  FREE_DELIVERY: "The delivery fee is waived. Pickup orders gain nothing.",
};

const optionalCount = (max: number, message: string) => z.number().int("Use a whole number").min(1, message).max(max, `Use ${max.toLocaleString("en-NG")} or fewer`).optional();

/** The form's own shape: dates and times as Lagos wall-clock text, the two kinds of value kept apart. */
const couponFormSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(3, "Use at least 3 characters")
      .max(30, "Use 30 characters or fewer")
      .regex(/^[A-Za-z0-9_-]+$/, "Use letters, numbers, hyphens and underscores only"),
    description: z.string().trim().max(200, "Keep it under 200 characters"),
    campaign: z.string().trim().max(80, "Keep it under 80 characters"),
    type: z.enum(COUPON_TYPES),
    percent: z.number().int("Use a whole number").min(1, "Enter a percentage between 1 and 100").max(100, "Enter a percentage between 1 and 100").optional(),
    amount: z.number().int().min(0).max(MAX_AMOUNT_KOBO).nullable(),
    maxDiscount: z.number().int().min(1, "Enter an amount, or leave empty for no cap").max(MAX_AMOUNT_KOBO).nullable(),
    minSubtotal: z.number().int().min(0).max(MAX_AMOUNT_KOBO).nullable(),
    startDate: z.string(),
    startTime: z.string(),
    endDate: z.string(),
    endTime: z.string(),
    usageLimit: optionalCount(1_000_000, "Use at least 1, or leave empty for no limit"),
    perCustomerLimit: optionalCount(1000, "Use at least 1, or leave empty for no limit"),
    categoryIds: z.array(z.string()).max(50, "Choose 50 categories or fewer"),
    productIds: z.array(z.string()).max(200, "Choose 200 products or fewer"),
    isActive: z.boolean(),
  })
  .superRefine((value, ctx) => {
    if (value.type === "PERCENT" && value.percent === undefined) ctx.addIssue({ code: "custom", path: ["percent"], message: "Enter a percentage between 1 and 100" });
    if (value.type === "FIXED" && (value.amount === null || value.amount < 1)) ctx.addIssue({ code: "custom", path: ["amount"], message: "Enter the amount to take off" });
    for (const side of ["start", "end"] as const) {
      const date = value[`${side}Date`];
      const time = value[`${side}Time`];
      if (date && !isDateKey(date)) ctx.addIssue({ code: "custom", path: [`${side}Date`], message: "Enter a real date" });
      if (date && parseTimeOfDay(time) === null) ctx.addIssue({ code: "custom", path: [`${side}Time`], message: "Enter a time, such as 09:00" });
    }
    const starts = toStart(value);
    const ends = toEnd(value);
    if (starts && ends && ends <= starts) ctx.addIssue({ code: "custom", path: ["endDate"], message: "The end must be after the start" });
  });

type CouponFormValues = z.input<typeof couponFormSchema>;
type CouponFormOutput = z.output<typeof couponFormSchema>;

function toStart(value: Pick<CouponFormValues, "startDate" | "startTime">): Date | null {
  return value.startDate && isDateKey(value.startDate) ? instantOf(value.startDate, parseTimeOfDay(value.startTime) ?? 0) : null;
}

function toEnd(value: Pick<CouponFormValues, "endDate" | "endTime">): Date | null {
  return value.endDate && isDateKey(value.endDate) ? instantOf(value.endDate, parseTimeOfDay(value.endTime) ?? LAST_MINUTE) : null;
}

function toValues(coupon: CouponRecord | null): CouponFormValues {
  return {
    code: coupon?.code ?? "",
    description: coupon?.description ?? "",
    campaign: coupon?.campaign ?? "",
    type: coupon?.type ?? "PERCENT",
    percent: coupon?.type === "PERCENT" ? coupon.value : undefined,
    amount: coupon?.type === "FIXED" ? coupon.value : null,
    maxDiscount: coupon?.type === "PERCENT" ? coupon.maxDiscount : null,
    minSubtotal: coupon && coupon.minSubtotal > 0 ? coupon.minSubtotal : null,
    startDate: coupon?.startsAt ? dateKeyAt(coupon.startsAt) : "",
    startTime: coupon?.startsAt ? minutesToTimeInput(minutesOfDayAt(coupon.startsAt)) : "00:00",
    endDate: coupon?.endsAt ? dateKeyAt(coupon.endsAt) : "",
    endTime: coupon?.endsAt ? minutesToTimeInput(minutesOfDayAt(coupon.endsAt)) : "23:59",
    usageLimit: coupon?.usageLimit ?? undefined,
    perCustomerLimit: coupon?.perCustomerLimit ?? undefined,
    categoryIds: coupon?.scope.categoryIds ?? [],
    productIds: coupon?.scope.productIds ?? [],
    isActive: coupon?.isActive ?? true,
  };
}

/** What the server action takes (`couponInputSchema`); amounts stay in kobo. */
function toInput(value: CouponFormOutput): CouponInput {
  return {
    code: value.code.toUpperCase(),
    description: value.description,
    campaign: value.campaign,
    type: value.type,
    value: value.type === "PERCENT" ? (value.percent ?? 0) : value.type === "FIXED" ? (value.amount ?? 0) : 0,
    maxDiscount: value.type === "PERCENT" ? value.maxDiscount : null,
    minSubtotal: value.minSubtotal ?? 0,
    startsAt: toStart(value),
    endsAt: toEnd(value),
    usageLimit: value.usageLimit ?? null,
    perCustomerLimit: value.perCustomerLimit ?? null,
    scope: { categoryIds: value.categoryIds, productIds: value.productIds },
    isActive: value.isActive,
  };
}

const SERVER_FIELDS: Record<string, keyof CouponFormValues> = {
  "data.code": "code",
  "data.description": "description",
  "data.campaign": "campaign",
  "data.type": "type",
  "data.maxDiscount": "maxDiscount",
  "data.minSubtotal": "minSubtotal",
  "data.startsAt": "startDate",
  "data.endsAt": "endDate",
  "data.usageLimit": "usageLimit",
  "data.perCustomerLimit": "perCustomerLimit",
  "data.isActive": "isActive",
};

/** Puts the server's field errors (paths under `data.`) onto this form's fields. */
function mapServerErrors(failure: ActionFail, type: CouponTypeValue): ActionFail {
  const fieldErrors: Record<string, string[]> = {};
  for (const [path, messages] of Object.entries(failure.fieldErrors ?? {})) {
    const target = path === "data.value" ? (type === "PERCENT" ? "percent" : "amount") : (SERVER_FIELDS[path] ?? "_form");
    (fieldErrors[target] ??= []).push(...messages);
  }
  return { ...failure, fieldErrors };
}

export interface CouponFormProps {
  /** Null to create a coupon. */
  coupon: CouponRecord | null;
  categories: { id: string; name: string; isActive: boolean }[];
  products: PickerProduct[];
}

/** Every setting of a coupon. Money in naira (stored as kobo), percentages as whole numbers, dates in Lagos time. */
export function CouponForm({ coupon, categories, products }: CouponFormProps) {
  const router = useRouter();
  const id = useId();
  const isNew = coupon === null;
  const form = useZodForm(couponFormSchema, { defaultValues: toValues(coupon) });
  const { pending, run } = useAction();
  const allowLeave = useUnsavedChangesGuard(form.formState.isDirty);
  const type = (useWatch({ control: form.control, name: "type" }) ?? "PERCENT") as CouponTypeValue;
  const locked = (coupon?.usedCount ?? 0) > 0;

  const submit = form.handleSubmit((values) =>
    run(() => saveCouponAction({ id: coupon?.id ?? null, data: toInput(values) }), {
      refresh: !isNew,
      onOk: (saved) => {
        if (isNew) {
          toast.success(`${saved.code} created`);
          allowLeave.current = true;
          router.push(`/admin/promotions/${saved.id}`);
          return;
        }
        toast.success(`${saved.code} saved`);
        form.reset({ ...values, code: saved.code });
      },
      onFail: (failure) => {
        applyActionErrors(form, mapServerErrors(failure, values.type));
        toast.error(failure.message);
      },
    }),
  );

  return (
    <form noValidate onSubmit={submit} className="grid min-w-0 gap-5">
      <FormRootError form={form} />

      <Panel>
        <FormSection title="The code">
          <FormGrid>
            <TextField
              form={form}
              name="code"
              label="Code customers type"
              required
              maxLength={30}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              readOnly={locked}
              inputClassName="uppercase tracking-wide"
              hint={locked ? `Used ${coupon?.usedCount.toLocaleString("en-NG")} times, so it can no longer be renamed.` : "Letters, numbers, hyphens and underscores. Stored in capitals; customers can type it in any case."}
            />
            <TextField form={form} name="campaign" label="Campaign" optional maxLength={80} autoComplete="off" hint="For your own records, e.g. Christmas 2026. Customers never see it." />
            <TextField form={form} name="description" label="Description" optional maxLength={200} autoComplete="off" className="sm:col-span-2" hint="Shown to the customer in their cart under the code, e.g. 15% off celebration cakes." />
          </FormGrid>
          <SwitchField form={form} name="isActive" label="On" hint="Customers can use the code while it is on and within its dates. Turn it off to stop it at once." />
        </FormSection>
      </Panel>

      <Panel>
        <FormSection title="The discount">
          <Controller
            control={form.control}
            name="type"
            render={({ field }) => (
              <fieldset className="min-w-0">
                <legend className="text-sm font-medium text-espresso">Type</legend>
                <div className="mt-2 grid min-w-0 gap-2 sm:grid-cols-3">
                  {COUPON_TYPES.map((value) => {
                    const checked = field.value === value;
                    const optionId = `${id}-type-${value}`;
                    return (
                      <label
                        key={value}
                        htmlFor={optionId}
                        className={cn(
                          "flex min-w-0 cursor-pointer gap-3 rounded-control border p-3 transition-colors duration-150 ease-brand",
                          "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-champagne-ink",
                          checked ? "border-espresso bg-ivory" : "border-line-strong bg-white hover:border-muted",
                        )}
                      >
                        <input
                          id={optionId}
                          type="radio"
                          name={field.name}
                          value={value}
                          checked={checked}
                          onChange={() => field.onChange(value)}
                          onBlur={field.onBlur}
                          className="mt-0.5 size-5 shrink-0 accent-deep"
                        />
                        <span className="min-w-0">
                          <span className="block font-medium text-espresso">{COUPON_TYPE_LABELS[value]}</span>
                          <span className="mt-0.5 block text-sm text-muted">{TYPE_HINTS[value]}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            )}
          />

          <FormGrid>
            {type === "PERCENT" ? (
              <>
                <TextField form={form} name="percent" label="Percentage off" required type="number" inputMode="numeric" min={1} max={100} step={1} hint="A whole number from 1 to 100." />
                <MoneyField form={form} name="maxDiscount" label="Most it can take off" optional hint="Leave empty for no cap." />
              </>
            ) : null}
            {type === "FIXED" ? <MoneyField form={form} name="amount" label="Amount off" required /> : null}
            <MoneyField form={form} name="minSubtotal" label="Minimum spend" optional hint="The cart's item total before delivery. Leave empty for none." />
          </FormGrid>
        </FormSection>
      </Panel>

      <Panel>
        <FormSection title="When it works" description="Lagos time. Leave the start empty to begin straight away, and the end empty to run until you turn it off.">
          <div className="grid min-w-0 gap-4 lg:grid-cols-2">
            <fieldset className="min-w-0">
              <legend className="text-sm font-semibold text-espresso">Starts</legend>
              <div className="mt-2 grid min-w-0 gap-3 xs:grid-cols-2">
                <TextField form={form} name="startDate" label="Date" optional type="date" />
                <TextField form={form} name="startTime" label="Time" type="time" step={60} />
              </div>
            </fieldset>
            <fieldset className="min-w-0">
              <legend className="text-sm font-semibold text-espresso">Ends</legend>
              <div className="mt-2 grid min-w-0 gap-3 xs:grid-cols-2">
                <TextField form={form} name="endDate" label="Date" optional type="date" />
                <TextField form={form} name="endTime" label="Time" type="time" step={60} />
              </div>
            </fieldset>
          </div>
        </FormSection>
      </Panel>

      <Panel>
        <FormSection title="Limits">
          <FormGrid>
            <TextField form={form} name="usageLimit" label="Total uses" optional type="number" inputMode="numeric" min={1} step={1} hint="Across all customers. Leave empty for no limit." />
            <TextField
              form={form}
              name="perCustomerLimit"
              label="Uses per customer"
              optional
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              hint="Counted by account, or by email for guests. Leave empty for no limit."
            />
          </FormGrid>
        </FormSection>
      </Panel>

      <Panel>
        <FormSection
          title="What it applies to"
          description="Leave both empty for the whole cart. Otherwise the discount is worked out on the matching items only; the minimum spend still counts the whole cart."
        >
          <Controller
            control={form.control}
            name="categoryIds"
            render={({ field }) => {
              const value = field.value ?? [];
              return (
                <fieldset className="min-w-0">
                  <legend className="text-sm font-medium text-espresso">Categories</legend>
                  {categories.length === 0 ? <p className="mt-1 text-sm text-muted">There are no categories yet.</p> : null}
                  <div className="mt-1 flex min-w-0 flex-wrap gap-x-6 gap-y-0">
                    {categories.map((category) => {
                      const checkboxId = `${id}-category-${category.id}`;
                      return (
                        <div key={category.id} className="flex min-h-11 min-w-0 items-center gap-3">
                          <Checkbox
                            id={checkboxId}
                            checked={value.includes(category.id)}
                            onCheckedChange={(checked) => field.onChange(checked === true ? [...value, category.id] : value.filter((other) => other !== category.id))}
                          />
                          <Label htmlFor={checkboxId} className="font-normal break-anywhere">
                            {category.name}
                            {category.isActive ? null : <span className="text-muted"> (hidden)</span>}
                          </Label>
                        </div>
                      );
                    })}
                  </div>
                </fieldset>
              );
            }}
          />
          <Controller
            control={form.control}
            name="productIds"
            render={({ field, fieldState }) => (
              <ProductPicker label="Products" value={field.value ?? []} onChange={field.onChange} options={products} max={200} hint="In addition to any categories ticked above." error={fieldState.error?.message} />
            )}
          />
        </FormSection>
      </Panel>

      <div className="flex min-w-0 flex-col-reverse gap-2 xs:flex-row xs:justify-end">
        {form.formState.isDirty && !isNew ? (
          <Button variant="ghost" disabled={pending} onClick={() => form.reset(toValues(coupon))}>
            Undo changes
          </Button>
        ) : null}
        <Button type="submit" loading={pending}>
          {isNew ? "Create coupon" : "Save coupon"}
        </Button>
      </div>
    </form>
  );
}
