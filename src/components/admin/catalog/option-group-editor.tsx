"use client";

import { BookmarkPlus, ChevronDown, Copy, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Controller, useFieldArray, useWatch } from "react-hook-form";
import { OPTION_KIND_LABELS, OPTION_KINDS, type OptionKind } from "@/modules/catalog/types";
import { saveOptionTemplateAction } from "@/modules/catalog/admin-actions";
import { MoneyField } from "@/components/forms/money-input";
import { Field, SelectField, SwitchField, TextField } from "@/components/forms/field";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MoveButtons, useAction } from "@/components/admin/catalog/shared";
import { blankChoice, blankGroup, groupFromTemplate, keyFromLabel, uniqueKey, type ProductForm, type TemplateOption } from "@/components/admin/catalog/product-form";

const MAX_GROUPS = 30;
const MAX_CHOICES = 60;
const CHOICE_KINDS: OptionKind[] = ["single", "multi", "colour"];

const KIND_OPTIONS = OPTION_KINDS.map((kind) => ({ value: kind, label: OPTION_KIND_LABELS[kind] }));

/** Customisation: flavours, fillings, colours, a message, reference photos. */
export function OptionGroupEditor({ form, templates }: { form: ProductForm; templates: TemplateOption[] }) {
  const { fields, append, remove, move } = useFieldArray({ control: form.control, name: "optionGroups", keyName: "_key" });
  const groups = useWatch({ control: form.control, name: "optionGroups" }) ?? [];
  const [open, setOpen] = useState<string[]>([]);
  /** Groups whose key still follows their label (new, untouched ones). */
  const [autoKey, setAutoKey] = useState<string[]>([]);

  const takenKeys = (exceptIndex?: number) => groups.filter((_, index) => index !== exceptIndex).map((group) => group.key);

  const addBlank = () => {
    const group = blankGroup();
    append(group);
    setAutoKey((current) => [...current, group.id]);
    setOpen((current) => [...current, group.id]);
  };

  const addFromTemplate = (template: TemplateOption) => {
    const group = groupFromTemplate(template, takenKeys());
    append(group);
    setOpen((current) => [...current, group.id]);
  };

  return (
    <div className="grid min-w-0 gap-4">
      <p className="text-sm text-cocoa">Options let customers personalise the product. Each one can add to the price. Leave &ldquo;Applies to&rdquo; empty to offer it on every size.</p>

      {fields.length === 0 ? <p className="rounded-panel border border-dashed border-line-strong p-4 text-sm text-muted">No options yet. Customers will choose a size and quantity only.</p> : null}

      <Accordion type="multiple" value={open} onValueChange={setOpen} className="grid min-w-0 gap-3">
        {fields.map((field, index) => {
          const group = groups[index];
          const id = group?.id ?? field._key;
          const label = group?.label?.trim() || `Option ${index + 1}`;
          const hasError = Boolean(form.formState.errors.optionGroups?.[index]);
          return (
            <AccordionItem key={field._key} value={id} className="min-w-0 rounded-panel border border-line bg-ivory/60 px-3 sm:px-4">
              <div className="flex min-w-0 items-center gap-2">
                <div className="min-w-0 flex-1">
                  <AccordionTrigger className="py-3">
                    <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-semibold">{label}</span>
                      <Badge size="sm">{OPTION_KIND_LABELS[(group?.kind ?? "single") as OptionKind]}</Badge>
                      {group?.required ? <Badge size="sm" tone="blush">Required</Badge> : null}
                      {hasError ? (
                        <Badge size="sm" tone="danger">
                          Needs attention
                        </Badge>
                      ) : null}
                    </span>
                  </AccordionTrigger>
                </div>
                <MoveButtons index={index} count={fields.length} onMove={(by) => move(index, index + by)} label={label} dense className="hidden 2xs:inline-flex" />
              </div>
              <AccordionContent className="text-espresso">
                <GroupFields
                  form={form}
                  index={index}
                  autoKey={autoKey.includes(id)}
                  stopAutoKey={() => setAutoKey((current) => current.filter((other) => other !== id))}
                  takenKeys={() => takenKeys(index)}
                />
                <div className="mt-4 flex min-w-0 flex-col gap-2 border-t border-line pt-4 2xs:flex-row 2xs:flex-wrap 2xs:items-center 2xs:justify-between">
                  <SaveTemplateButton form={form} index={index} />
                  <div className="flex flex-wrap items-center gap-1">
                    <MoveButtons index={index} count={fields.length} onMove={(by) => move(index, index + by)} label={label} className="2xs:hidden" />
                    <Button variant="destructive" size="sm" onClick={() => remove(index)}>
                      <Trash2 aria-hidden="true" />
                      Remove option
                    </Button>
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>

      <div className="flex min-w-0 flex-col gap-2 2xs:flex-row 2xs:flex-wrap">
        <Button variant="secondary" disabled={fields.length >= MAX_GROUPS} onClick={addBlank}>
          <Plus aria-hidden="true" />
          Add an option
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="soft" disabled={fields.length >= MAX_GROUPS || templates.length === 0}>
              <Copy aria-hidden="true" />
              Copy from a template
              <ChevronDown aria-hidden="true" className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuLabel>Saved templates</DropdownMenuLabel>
            {templates.map((template) => (
              <DropdownMenuItem key={template.id} onSelect={() => addFromTemplate(template)}>
                <span className="min-w-0 break-anywhere">
                  {template.name}
                  <span className="block text-xs text-muted">
                    {OPTION_KIND_LABELS[template.group.kind]}
                    {template.group.choices.length ? ` · ${template.group.choices.length} choices` : ""}
                  </span>
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {templates.length === 0 ? <p className="text-sm text-muted">No templates saved yet. Use &ldquo;Save as template&rdquo; on an option to reuse it on other products.</p> : null}
    </div>
  );
}

function GroupFields({ form, index, autoKey, stopAutoKey, takenKeys }: { form: ProductForm; index: number; autoKey: boolean; stopAutoKey: () => void; takenKeys: () => string[] }) {
  const kind = (useWatch({ control: form.control, name: `optionGroups.${index}.kind` }) ?? "single") as OptionKind;
  const variants = useWatch({ control: form.control, name: "variants" }) ?? [];
  const appliesError = form.formState.errors.optionGroups?.[index]?.appliesToVariantIds?.message;

  return (
    <div className="grid min-w-0 gap-4">
      <div className="grid min-w-0 gap-4 sm:grid-cols-2">
        <TextField
          form={form}
          name={`optionGroups.${index}.label`}
          label="Name customers see"
          required
          maxLength={80}
          placeholder="e.g. Flavour"
          registerOptions={{
            onChange: (event: { target: { value: string } }) => {
              if (autoKey) form.setValue(`optionGroups.${index}.key`, uniqueKey(keyFromLabel(event.target.value), takenKeys()), { shouldDirty: true });
            },
          }}
        />
        <TextField
          form={form}
          name={`optionGroups.${index}.key`}
          label="Key"
          required
          maxLength={40}
          autoComplete="off"
          hint="Used in order records. Lowercase letters, numbers and underscores."
          registerOptions={{ onChange: stopAutoKey }}
        />
        <TextField form={form} name={`optionGroups.${index}.helpText`} label="Help text" optional maxLength={200} className="sm:col-span-2" placeholder="e.g. Choose up to two flavours" />
        <SelectField
          form={form}
          name={`optionGroups.${index}.kind`}
          label="Type of option"
          options={KIND_OPTIONS}
          registerOptions={{
            onChange: (event: { target: { value: string } }) => {
              const next = event.target.value as OptionKind;
              const choices = form.getValues(`optionGroups.${index}.choices`) ?? [];
              if (CHOICE_KINDS.includes(next) && choices.length === 0) form.setValue(`optionGroups.${index}.choices`, [blankChoice()], { shouldDirty: true });
            },
          }}
        />
        <div className="flex items-end">
          <SwitchField form={form} name={`optionGroups.${index}.required`} label="Customers must fill this in" className="w-full" />
        </div>
      </div>

      <KindLimits form={form} index={index} kind={kind} />

      <Controller
        control={form.control}
        name={`optionGroups.${index}.appliesToVariantIds`}
        render={({ field }) => {
          const value = field.value ?? [];
          return (
            <fieldset className="min-w-0">
              <legend className="text-sm font-medium text-espresso">Applies to</legend>
              <p className="mt-0.5 text-sm text-muted">{value.length === 0 ? "Every size. Tick sizes to limit this option to them." : "Only the ticked sizes."}</p>
              <div className="mt-2 flex min-w-0 flex-wrap gap-x-5 gap-y-1">
                {variants.map((variant, variantIndex) => {
                  const checkboxId = `applies-${index}-${variant.id}`;
                  return (
                    <div key={variant.id} className="flex min-h-11 min-w-0 items-center gap-3">
                      <Checkbox
                        id={checkboxId}
                        checked={value.includes(variant.id)}
                        onCheckedChange={(checked) => field.onChange(checked === true ? [...value, variant.id] : value.filter((other) => other !== variant.id))}
                      />
                      <Label htmlFor={checkboxId} className="font-normal break-anywhere">
                        {variant.label?.trim() || `Size ${variantIndex + 1}`}
                      </Label>
                    </div>
                  );
                })}
              </div>
              {appliesError ? (
                <p role="alert" className="mt-1 text-sm font-medium text-danger">
                  {appliesError}
                </p>
              ) : null}
            </fieldset>
          );
        }}
      />

      {CHOICE_KINDS.includes(kind) ? <ChoiceList form={form} groupIndex={index} kind={kind} /> : null}
    </div>
  );
}

function KindLimits({ form, index, kind }: { form: ProductForm; index: number; kind: OptionKind }) {
  const number = (name: "min" | "max" | "maxLength", label: string, hint?: string) => (
    <TextField form={form} name={`optionGroups.${index}.${name}`} label={label} optional hint={hint} type="number" inputMode="numeric" min={name === "min" ? 0 : 1} step={1} />
  );
  const price = <MoneyField form={form} name={`optionGroups.${index}.priceDelta`} label="Added to the price when filled in" emptyAs="undefined" hint="Leave at 0 for no charge." />;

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

function ChoiceList({ form, groupIndex, kind }: { form: ProductForm; groupIndex: number; kind: OptionKind }) {
  const { fields, append, remove, move } = useFieldArray({ control: form.control, name: `optionGroups.${groupIndex}.choices`, keyName: "_key" });
  const choices = useWatch({ control: form.control, name: `optionGroups.${groupIndex}.choices` }) ?? [];
  const max = useWatch({ control: form.control, name: `optionGroups.${groupIndex}.max` });
  const listError = form.formState.errors.optionGroups?.[groupIndex]?.choices?.message ?? form.formState.errors.optionGroups?.[groupIndex]?.choices?.root?.message;
  const singleDefault = kind === "single" || (kind === "colour" && (max ?? 1) <= 1);

  const setDefault = (choiceIndex: number, checked: boolean) => {
    choices.forEach((_, other) => {
      if (other === choiceIndex) form.setValue(`optionGroups.${groupIndex}.choices.${other}.isDefault`, checked, { shouldDirty: true });
      else if (checked && singleDefault) form.setValue(`optionGroups.${groupIndex}.choices.${other}.isDefault`, false, { shouldDirty: true });
    });
  };

  return (
    <fieldset className="min-w-0">
      <legend className="text-sm font-medium text-espresso">Choices</legend>
      <div className="mt-2 grid min-w-0 gap-3">
        {fields.map((field, choiceIndex) => {
          const choice = choices[choiceIndex];
          const label = choice?.label?.trim() || `Choice ${choiceIndex + 1}`;
          const base = `optionGroups.${groupIndex}.choices.${choiceIndex}` as const;
          // Ids come from the position, not the row key: the row key is random, so the server and the browser would disagree.
          const defaultId = `choice-default-${groupIndex}-${choiceIndex}`;
          return (
            <div key={field._key} className="@container min-w-0 rounded-control border border-line bg-white p-3">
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
                            id={`swatch-${groupIndex}-${choiceIndex}`}
                            type="color"
                            value={swatch.value ?? "#ead8d0"}
                            onChange={(event) => swatch.onChange(event.target.value)}
                            className="size-9 shrink-0 cursor-pointer rounded-full border border-line-strong bg-white p-0.5"
                          />
                          <Label htmlFor={`swatch-${groupIndex}-${choiceIndex}`} className="font-normal">
                            Swatch {swatch.value ? <span className="text-xs text-muted uppercase">{swatch.value}</span> : <span className="text-xs text-muted">(not set)</span>}
                          </Label>
                        </div>
                      )}
                    />
                  ) : null}
                  <div className="flex min-h-11 items-center gap-3">
                    <Checkbox id={defaultId} checked={Boolean(choice?.isDefault)} onCheckedChange={(checked) => setDefault(choiceIndex, checked === true)} />
                    <Label htmlFor={defaultId} className="font-normal">
                      Selected by default
                    </Label>
                  </div>
                  <SwitchField form={form} name={`${base}.isActive`} label="Available" className="min-w-32" />
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <MoveButtons index={choiceIndex} count={fields.length} onMove={(by) => move(choiceIndex, choiceIndex + by)} label={label} dense />
                  <Button variant="ghost" size="icon-sm" aria-label={`Remove ${label}`} onClick={() => remove(choiceIndex)} className="text-danger">
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {listError ? (
        <p role="alert" className="mt-2 text-sm font-medium text-danger">
          {listError}
        </p>
      ) : null}
      <Button variant="secondary" size="sm" className="mt-3" disabled={fields.length >= MAX_CHOICES} onClick={() => append(blankChoice(), { shouldFocus: true })}>
        <Plus aria-hidden="true" />
        Add a choice
      </Button>
    </fieldset>
  );
}

function SaveTemplateButton({ form, index }: { form: ProductForm; index: number }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { pending, run } = useAction();

  const save = async () => {
    if (name.trim().length < 2) {
      setError("Name the template (at least 2 characters).");
      return;
    }
    const valid = await form.trigger(`optionGroups.${index}`);
    if (!valid) {
      setError("Fix the highlighted fields in this option first.");
      return;
    }
    const group = form.getValues(`optionGroups.${index}`);
    const ok = await run(() => saveOptionTemplateAction({ id: null, name: name.trim(), group: group as Parameters<typeof saveOptionTemplateAction>[0]["group"] }), {
      success: `Saved "${name.trim()}" as a template`,
      onFail: (failure) => setError(failure.fieldErrors?.name?.[0] ?? failure.message),
    });
    if (ok) setOpen(false);
  };

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => {
          setName(form.getValues(`optionGroups.${index}.label`) ?? "");
          setError(null);
          setOpen(true);
        }}
      >
        <BookmarkPlus aria-hidden="true" />
        Save as template
      </Button>
      <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save as a template</DialogTitle>
            <DialogDescription>Reuse this option on other products. Products keep their own copy, so editing a template later never changes a live product.</DialogDescription>
          </DialogHeader>
          <form
            className="mt-4"
            onSubmit={(event) => {
              event.preventDefault();
              event.stopPropagation();
              void save();
            }}
          >
            <Field label="Template name" htmlFor={`template-name-${index}`} error={error} required>
              <Input id={`template-name-${index}`} value={name} maxLength={80} onChange={(event) => setName(event.target.value)} aria-invalid={error ? true : undefined} aria-describedby={error ? `template-name-${index}-error` : undefined} />
            </Field>
            <DialogFooter>
              <Button variant="ghost" disabled={pending} onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={pending}>
                Save template
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
