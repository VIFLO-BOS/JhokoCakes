"use client";

import { Plus, Trash2 } from "lucide-react";
import { useFieldArray, useWatch } from "react-hook-form";
import { MoneyField } from "@/components/forms/money-input";
import { SwitchField, TextField } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { MoveButtons } from "@/components/admin/catalog/shared";
import { ATTRIBUTE_LABELS, ATTRIBUTES_BY_TYPE, blankVariant, type ProductForm } from "@/components/admin/catalog/product-form";

const MAX_VARIANTS = 40;

/** Sizes, packs or bottles: each with its own price, and stock when the product tracks it. */
export function VariantEditor({ form }: { form: ProductForm }) {
  const { fields, append, remove, move } = useFieldArray({ control: form.control, name: "variants", keyName: "_key" });
  const variants = useWatch({ control: form.control, name: "variants" }) ?? [];
  const type = useWatch({ control: form.control, name: "type" });
  const mode = useWatch({ control: form.control, name: "availability.mode" });
  const attributes = ATTRIBUTES_BY_TYPE[type] ?? [];
  const defaultId = variants.find((variant) => variant.isActive !== false && variant.isDefault)?.id ?? variants.find((variant) => variant.isActive !== false)?.id ?? "";
  const listError = form.formState.errors.variants?.message ?? form.formState.errors.variants?.root?.message;

  const setDefault = (id: string) => {
    variants.forEach((variant, index) => form.setValue(`variants.${index}.isDefault`, variant.id === id, { shouldDirty: true }));
  };

  const removeAt = (index: number) => {
    const id = variants[index]?.id;
    remove(index);
    if (!id) return;
    // Options limited to this size no longer refer to it.
    const groups = form.getValues("optionGroups") ?? [];
    groups.forEach((group, groupIndex) => {
      const applies = group.appliesToVariantIds ?? [];
      if (applies.includes(id)) form.setValue(`optionGroups.${groupIndex}.appliesToVariantIds`, applies.filter((other) => other !== id), { shouldDirty: true });
    });
  };

  return (
    <div className="grid min-w-0 gap-4">
      <p className="text-sm text-cocoa">
        Each size or pack has its own price.{" "}
        {mode === "stocked" ? "Stock is counted per size." : "Stock counts appear here when availability is set to stocked."}
      </p>

      <RadioGroup value={defaultId} onValueChange={setDefault} aria-label="Size shown first" className="gap-4">
        {fields.map((field, index) => {
          const variant = variants[index];
          const label = variant?.label?.trim() || `Size ${index + 1}`;
          // From the position, not the row key: the row key is random, so the server and the browser would disagree.
          const radioId = `variant-default-${index}`;
          return (
            <fieldset key={field._key} className="@container min-w-0 rounded-panel border border-line bg-ivory/60 p-3 sm:p-4">
              <legend className="sr-only">{label}</legend>
              <div className="grid min-w-0 gap-3 @lg:grid-cols-2">
                <TextField form={form} name={`variants.${index}.label`} label="Name" required placeholder={type === "drink" ? "e.g. 50cl bottle" : type === "small_chops" ? "e.g. Party tray (50 pieces)" : "e.g. 8-inch round"} maxLength={80} />
                <MoneyField form={form} name={`variants.${index}.price`} label="Price" required />
              </div>
              <div className="mt-3 grid min-w-0 grid-cols-1 gap-3 @xs:grid-cols-2 @3xl:grid-cols-4">
                <TextField form={form} name={`variants.${index}.sku`} label="SKU" optional maxLength={40} autoComplete="off" />
                {attributes.map((attribute) => (
                  <TextField
                    key={attribute}
                    form={form}
                    name={`variants.${index}.attributes.${attribute}`}
                    label={ATTRIBUTE_LABELS[attribute].label}
                    optional
                    type="number"
                    inputMode={ATTRIBUTE_LABELS[attribute].step ? "decimal" : "numeric"}
                    min={ATTRIBUTE_LABELS[attribute].step ?? 1}
                    step={ATTRIBUTE_LABELS[attribute].step ?? 1}
                  />
                ))}
                {mode === "stocked" ? <TextField form={form} name={`variants.${index}.stock`} label="In stock" type="number" inputMode="numeric" min={0} step={1} /> : null}
              </div>
              <div className="mt-3 flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line pt-3">
                <div className="flex min-w-0 flex-wrap items-center gap-x-6 gap-y-1">
                  <div className="flex min-h-11 items-center gap-3">
                    <RadioGroupItem id={radioId} value={variant?.id ?? ""} disabled={variant?.isActive === false} />
                    <Label htmlFor={radioId} className="font-normal">
                      Shown first
                    </Label>
                  </div>
                  <SwitchField form={form} name={`variants.${index}.isActive`} label="On sale" className="min-w-36" />
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <MoveButtons index={index} count={fields.length} onMove={(by) => move(index, index + by)} label={label} />
                  <Button variant="ghost" size="icon" aria-label={`Remove ${label}`} disabled={fields.length <= 1} onClick={() => removeAt(index)} className="text-danger">
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </fieldset>
          );
        })}
      </RadioGroup>

      {listError ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {listError}
        </p>
      ) : null}

      <div>
        <Button variant="secondary" disabled={fields.length >= MAX_VARIANTS} onClick={() => append(blankVariant(fields.length === 0), { shouldFocus: true })}>
          <Plus aria-hidden="true" />
          Add a size
        </Button>
        {fields.length >= MAX_VARIANTS ? <p className="mt-2 text-sm text-muted">A product can have up to {MAX_VARIANTS} sizes.</p> : null}
      </div>
    </div>
  );
}
