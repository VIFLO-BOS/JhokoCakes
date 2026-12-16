"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Controller, useFieldArray, useWatch, type UseFormReturn } from "react-hook-form";
import { z } from "zod";
import { OPTION_KIND_LABELS, OPTION_KINDS, optionGroupSchema, type OptionGroup, type OptionKind } from "@/modules/catalog/types";
import { saveOptionTemplateAction } from "@/modules/catalog/admin-actions";
import { MoneyField } from "@/components/forms/money-input";
import { SelectField, SwitchField, TextField } from "@/components/forms/field";
import { FormRootError, applyActionErrors, useZodForm } from "@/components/forms/form";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toaster";
import { FormSection, useAction } from "@/components/admin/catalog/shared";
import { blankChoice, blankGroup, keyFromLabel } from "@/components/admin/catalog/product-form";
import type { TemplateRow } from "@/components/admin/categories/types";

const CHOICE_KINDS: readonly OptionKind[] = ["single", "multi", "colour"];
const MAX_CHOICES = 60;
const KIND_OPTIONS = OPTION_KINDS.map((kind) => ({ value: kind, label: OPTION_KIND_LABELS[kind] }));

/** The product editor's rules for one option group, applied to a template before it is saved. */
const templateFormSchema = z
  .object({
    name: z.string().trim().min(2, "Name the template (at least 2 characters)").max(80),
    group: optionGroupSchema,
  })
  .superRefine((value, ctx) => {
    const { group } = value;
    if (CHOICE_KINDS.includes(group.kind) && !group.choices.some((choice) => choice.isActive)) {
      ctx.addIssue({ code: "custom", path: ["group", "choices"], message: "Add at least one available choice" });
    }
    if (group.min !== undefined && group.max !== undefined && group.min > group.max) {
      ctx.addIssue({ code: "custom", path: ["group", "max"], message: "Must be at least the lowest value" });
    }
  });

type TemplateFormValues = z.input<typeof templateFormSchema>;
type TemplateForm = UseFormReturn<TemplateFormValues, unknown, z.output<typeof templateFormSchema>>;

/** Keeps only the settings that mean something for the chosen kind of option. */
function tidy(group: OptionGroup): OptionGroup {
  const usesChoices = CHOICE_KINDS.includes(group.kind);
  const usesPrice = group.kind === "text" || group.kind === "number" || group.kind === "image";
  return {
    ...group,
    choices: usesChoices ? group.choices.map((choice) => (group.kind === "colour" ? choice : { ...choice, swatch: undefined })) : [],
    min: group.kind === "multi" || group.kind === "colour" || group.kind === "number" ? group.min : undefined,
    max: group.kind === "single" || group.kind === "text" ? undefined : group.max,
    maxLength: group.kind === "text" ? group.maxLength : undefined,
    priceDelta: usesPrice ? group.priceDelta : 0,
    appliesToVariantIds: [],
  };
}

export interface TemplateSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Null to create a template. */
  template: TemplateRow | null;
}

/** Create or edit a reusable option (flavours, a message, colours…) that the product editor can copy. */
export function TemplateSheet({ open, onOpenChange, template }: TemplateSheetProps) {
  const isNew = template === null;
  const form: TemplateForm = useZodForm(templateFormSchema, { defaultValues: template ? { name: template.name, group: template.group } : { name: "", group: blankGroup() } });
  const { pending, run } = useAction();
  /** A new template's key follows its label until someone edits the key. */
  const [autoKey, setAutoKey] = useState(isNew);

  const close = (next: boolean) => {
    if (next) return onOpenChange(true);
    if (pending) return;
    if (form.formState.isDirty && !window.confirm("Discard the changes to this template?")) return;
    onOpenChange(false);
  };

  const submit = form.handleSubmit((values) =>
    run(() => saveOptionTemplateAction({ id: template?.id ?? null, name: values.name, group: tidy(values.group) }), {
      success: isNew ? `Template "${values.name}" saved` : `"${values.name}" updated`,
      onOk: () => onOpenChange(false),
      onFail: (failure) => {
        applyActionErrors(form, failure);
        toast.error(failure.message);
      },
    }),
  );

  return (
    <Sheet open={open} onOpenChange={close}>
      <SheetContent className="xs:max-w-2xl">
        <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <SheetHeader>
            <SheetTitle>{isNew ? "New option template" : `Edit ${template.name}`}</SheetTitle>
            <SheetDescription>Products copy a template when it is added in the product editor. Editing it later never changes a product that already has a copy.</SheetDescription>
          </SheetHeader>

          <SheetBody className="grid content-start gap-8">
            <FormRootError form={form} />

            <FormSection title="Template">
              <TextField form={form} name="name" label="Template name" required maxLength={80} autoComplete="off" hint="For staff: how it is listed in the product editor's “Copy from a template” menu." />
            </FormSection>

            <FormSection title="Option">
              <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                <TextField
                  form={form}
                  name="group.label"
                  label="Name customers see"
                  required
                  maxLength={80}
                  placeholder="e.g. Flavour"
                  registerOptions={{
                    onChange: (event: { target: { value: string } }) => {
                      if (autoKey) form.setValue("group.key", keyFromLabel(event.target.value), { shouldDirty: true, shouldValidate: form.formState.isSubmitted });
                    },
                  }}
                />
                <TextField
                  form={form}
                  name="group.key"
                  label="Key"
                  required
                  maxLength={40}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  hint="Used in order records. Lowercase letters, numbers and underscores."
                  registerOptions={{ onChange: () => setAutoKey(false) }}
                />
                <TextField form={form} name="group.helpText" label="Help text" optional maxLength={200} className="sm:col-span-2" placeholder="e.g. Choose up to two flavours" />
                <SelectField
                  form={form}
                  name="group.kind"
                  label="Type of option"
                  options={KIND_OPTIONS}
                  registerOptions={{
                    onChange: (event: { target: { value: string } }) => {
                      const next = event.target.value as OptionKind;
                      const choices = form.getValues("group.choices") ?? [];
                      if (CHOICE_KINDS.includes(next) && choices.length === 0) form.setValue("group.choices", [blankChoice()], { shouldDirty: true });
                    },
                  }}
                />
                <div className="flex items-end">
                  <SwitchField form={form} name="group.required" label="Customers must fill this in" className="w-full" />
                </div>
              </div>
              <KindLimits form={form} />
            </FormSection>

            <ChoiceSection form={form} />
          </SheetBody>

          <SheetFooter className="xs:flex-row xs:justify-end">
            <Button variant="ghost" disabled={pending} onClick={() => close(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              {isNew ? "Save template" : "Save changes"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

function KindLimits({ form }: { form: TemplateForm }) {
  const kind = (useWatch({ control: form.control, name: "group.kind" }) ?? "single") as OptionKind;
  const number = (name: "min" | "max" | "maxLength", label: string, hint?: string) => (
    <TextField form={form} name={`group.${name}`} label={label} optional hint={hint} type="number" inputMode="numeric" min={name === "min" ? 0 : 1} step={1} />
  );
  const price = <MoneyField form={form} name="group.priceDelta" label="Added to the price when filled in" emptyAs="undefined" hint="Leave at 0 for no charge." />;

  switch (kind) {
    case "single":
      return null;
    case "multi":
      return (
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          {number("min", "Fewest choices")}
          {number("max", "Most choices", "Leave empty for no limit.")}
        </div>
      );
    case "colour":
      return (
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          {number("min", "Fewest colours")}
          {number("max", "Most colours", "Leave empty for one colour.")}
        </div>
      );
    case "number":
      return (
        <div className="grid min-w-0 gap-4 sm:grid-cols-3">
          {number("min", "Lowest number", "Default 0.")}
          {number("max", "Highest number")}
          {price}
        </div>
      );
    case "text":
      return (
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          {number("maxLength", "Longest text (characters)")}
          {price}
        </div>
      );
    case "image":
      return (
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          {number("max", "Most images")}
          {price}
        </div>
      );
  }
}

function ChoiceSection({ form }: { form: TemplateForm }) {
  const kind = (useWatch({ control: form.control, name: "group.kind" }) ?? "single") as OptionKind;
  const { fields, append, remove, move } = useFieldArray({ control: form.control, name: "group.choices", keyName: "_key" });
  const choices = useWatch({ control: form.control, name: "group.choices" }) ?? [];
  const max = useWatch({ control: form.control, name: "group.max" });
  const errors = form.formState.errors.group?.choices;
  const listError = errors?.message ?? errors?.root?.message;
  const singleDefault = kind === "single" || (kind === "colour" && (max ?? 1) <= 1);

  if (!CHOICE_KINDS.includes(kind)) return null;

  const setDefault = (choiceIndex: number, checked: boolean) => {
    choices.forEach((_, other) => {
      if (other === choiceIndex) form.setValue(`group.choices.${other}.isDefault`, checked, { shouldDirty: true });
      else if (checked && singleDefault) form.setValue(`group.choices.${other}.isDefault`, false, { shouldDirty: true });
    });
  };

  const moveTo = (from: number, by: -1 | 1, choiceId: string) => {
    move(from, from + by);
    window.requestAnimationFrame(() => {
      const pressed = document.getElementById(`choice-${choiceId}-${by === -1 ? "up" : "down"}`) as HTMLButtonElement | null;
      const partner = document.getElementById(`choice-${choiceId}-${by === -1 ? "down" : "up"}`) as HTMLButtonElement | null;
      (pressed && !pressed.disabled ? pressed : partner)?.focus();
    });
  };

  return (
    <FormSection title="Choices" description="What customers pick from. Each choice can add an amount or a percentage of the size's price.">
      {fields.map((field, index) => {
        const choice = choices[index];
        const choiceId = choice?.id ?? field._key;
        const label = choice?.label?.trim() || `Choice ${index + 1}`;
        const base = `group.choices.${index}` as const;
        const defaultId = `template-choice-default-${field._key}`;
        const swatchId = `template-choice-swatch-${field._key}`;
        return (
          <fieldset key={field._key} className="@container min-w-0 rounded-control border border-line bg-ivory/60 p-3">
            <legend className="sr-only">{label}</legend>
            <div className="grid min-w-0 gap-3 @md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
              <TextField form={form} name={`${base}.label`} label="Choice" required maxLength={80} />
              <SelectField
                form={form}
                name={`${base}.priceMode`}
                label="Price"
                options={[
                  { value: "flat", label: "Add an amount" },
                  { value: "percent", label: "Add a percentage" },
                ]}
                registerOptions={{ onChange: () => form.setValue(`${base}.priceDelta`, 0, { shouldDirty: true }) }}
              />
              {choice?.priceMode === "percent" ? (
                <TextField form={form} name={`${base}.priceDelta`} label="Percent of size price" type="number" inputMode="numeric" min={0} max={1000} step={1} />
              ) : (
                <MoneyField form={form} name={`${base}.priceDelta`} label="Amount" emptyAs="undefined" />
              )}
            </div>
            <div className="mt-3 flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <div className="flex min-w-0 flex-wrap items-center gap-x-6 gap-y-1">
                {kind === "colour" ? (
                  <Controller
                    control={form.control}
                    name={`${base}.swatch`}
                    render={({ field: swatch }) => (
                      <div className="flex min-h-11 items-center gap-2">
                        <input
                          id={swatchId}
                          type="color"
                          value={swatch.value ?? "#ead8d0"}
                          onChange={(event) => swatch.onChange(event.target.value)}
                          className="size-9 shrink-0 cursor-pointer rounded-full border border-line-strong bg-white p-0.5"
                        />
                        <Label htmlFor={swatchId} className="font-normal">
                          Swatch {swatch.value ? <span className="text-xs text-muted uppercase">{swatch.value}</span> : <span className="text-xs text-muted">(not set)</span>}
                        </Label>
                      </div>
                    )}
                  />
                ) : null}
                <div className="flex min-h-11 items-center gap-3">
                  <Checkbox id={defaultId} checked={Boolean(choice?.isDefault)} onCheckedChange={(checked) => setDefault(index, checked === true)} />
                  <Label htmlFor={defaultId} className="font-normal">
                    Selected by default
                  </Label>
                </div>
                <SwitchField form={form} name={`${base}.isActive`} label="Available" className="min-w-32" />
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Button id={`choice-${choiceId}-up`} variant="ghost" size="icon" aria-label={`Move ${label} up`} disabled={index === 0} onClick={() => moveTo(index, -1, choiceId)}>
                  <ArrowUp aria-hidden="true" />
                </Button>
                <Button id={`choice-${choiceId}-down`} variant="ghost" size="icon" aria-label={`Move ${label} down`} disabled={index >= fields.length - 1} onClick={() => moveTo(index, 1, choiceId)}>
                  <ArrowDown aria-hidden="true" />
                </Button>
                <Button variant="ghost" size="icon" aria-label={`Remove ${label}`} onClick={() => remove(index)} className="text-danger">
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
            </div>
          </fieldset>
        );
      })}
      {listError ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {listError}
        </p>
      ) : null}
      <Button variant="secondary" size="sm" className="min-h-11 w-fit" disabled={fields.length >= MAX_CHOICES} onClick={() => append(blankChoice(), { shouldFocus: true })}>
        <Plus aria-hidden="true" />
        Add a choice
      </Button>
    </FormSection>
  );
}
