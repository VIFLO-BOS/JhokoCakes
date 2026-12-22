"use client";

import { Controller } from "react-hook-form";
import type { z } from "zod";
import type { ActionFail } from "@/lib/result";
import { cn, slugify } from "@/lib/utils";
import { CATEGORY_GLYPHS, PRODUCT_TYPES, PRODUCT_TYPE_LABELS, categoryInputSchema } from "@/modules/catalog/types";
import { saveCategoryAction } from "@/modules/catalog/admin-actions";
import { CategoryGlyph } from "@/components/brand/logo";
import { FormGrid, SelectField, SwitchField, TextField, TextareaField } from "@/components/forms/field";
import { FormRootError, applyActionErrors, useZodForm } from "@/components/forms/form";
import { ImageUploader } from "@/components/media/image-uploader";
import { Button } from "@/components/ui/button";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toaster";
import { CharCount, FormSection, useAction } from "@/components/admin/catalog/shared";
import { GLYPH_LABELS, type CategoryRow } from "@/components/admin/categories/types";

type CategoryFormValues = z.input<typeof categoryInputSchema>;

const TYPE_OPTIONS = PRODUCT_TYPES.map((type) => ({ value: type, label: PRODUCT_TYPE_LABELS[type] }));

function toValues(category: CategoryRow | null): CategoryFormValues {
  if (!category) {
    return { name: "", slug: "", description: "", defaultProductType: "other", glyph: "sparkle", image: null, isActive: true, seoTitle: "", seoDescription: "" };
  }
  return {
    name: category.name,
    slug: category.slug,
    description: category.description,
    defaultProductType: category.defaultProductType,
    glyph: category.glyph,
    image: category.image,
    isActive: category.isActive,
    seoTitle: category.seoTitle,
    seoDescription: category.seoDescription,
  };
}

/** The action nests the category under `data`; field paths on the form do not. */
function withoutPrefix(failure: ActionFail): ActionFail {
  const fieldErrors = Object.fromEntries(Object.entries(failure.fieldErrors ?? {}).map(([path, messages]) => [path.replace(/^data\./, ""), messages]));
  return { ...failure, fieldErrors };
}

export interface CategorySheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Null to create a category. */
  category: CategoryRow | null;
}

/** Create or edit a category: every field the category schema has. Opens from the side. */
export function CategorySheet({ open, onOpenChange, category }: CategorySheetProps) {
  const form = useZodForm(categoryInputSchema, { defaultValues: toValues(category) });
  const { pending, run } = useAction();
  const isNew = category === null;
  const [name, slug, description, seoTitle, seoDescription] = form.watch(["name", "slug", "description", "seoTitle", "seoDescription"]);
  const address = (slug ?? "").trim() || slugify(name ?? "") || "…";

  const close = (next: boolean) => {
    if (next) return onOpenChange(true);
    if (pending) return;
    if (form.formState.isDirty && !window.confirm("Discard the changes to this category?")) return;
    onOpenChange(false);
  };

  const submit = form.handleSubmit((values) =>
    run(() => saveCategoryAction({ id: category?.id ?? null, data: values }), {
      success: isNew ? `"${values.name}" added` : `"${values.name}" saved`,
      onOk: () => onOpenChange(false),
      onFail: (failure) => {
        applyActionErrors(form, withoutPrefix(failure));
        toast.error(failure.message);
      },
    }),
  );

  return (
    <Sheet open={open} onOpenChange={close}>
      <SheetContent className="xs:max-w-xl">
        <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <SheetHeader>
            <SheetTitle>{isNew ? "New category" : `Edit ${category.name}`}</SheetTitle>
            <SheetDescription>{isNew ? "It shows in the shop menus straight away unless you turn off “Show in the shop”." : "Changes show in the shop straight away."}</SheetDescription>
          </SheetHeader>

          <SheetBody className="grid content-start gap-8">
            <FormRootError form={form} />

            <FormSection title="Basics">
              <TextField form={form} name="name" label="Name" required maxLength={80} autoComplete="off" />
              <TextField
                form={form}
                name="slug"
                label="Web address"
                optional
                maxLength={80}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                hint={
                  <>
                    <span className="break-anywhere">/shop/{address}</span>.{" "}
                    {isNew ? "Leave empty to make one from the name." : "Changing it breaks links people have saved or shared."} Lowercase letters, numbers and hyphens.
                  </>
                }
              />
              <div className="grid min-w-0 gap-1">
                <TextareaField form={form} name="description" label="Description" optional maxLength={400} rows={3} hint="One short sentence. It is shown on the homepage’s menu and price cards and at the top of the category’s shop page. Up to about 45 characters fits one line on the price cards." />
                <CharCount value={description ?? ""} max={400} className="justify-self-end" />
              </div>
              <SelectField form={form} name="defaultProductType" label="New products in it are usually" options={TYPE_OPTIONS} hint="Preselects the product type when staff add a product here." />
              <SwitchField form={form} name="isActive" label="Show in the shop" hint="When off, the category page, its place in the shop menus and its products are hidden from the shop, search and sitemap. Someone with a direct product link can still order." />
            </FormSection>

            <FormSection title="Look">
              <Controller
                control={form.control}
                name="image"
                render={({ field }) => (
                  <ImageUploader
                    purpose="category"
                    value={field.value ? [field.value] : []}
                    onChange={(next) => field.onChange(next[0] ?? null)}
                    max={1}
                    withAlt
                    withFocus
                    label="Photo"
                    hint="One photo, used on the homepage's category tiles and at the top of the category page. Describe it for people using screen readers."
                  />
                )}
              />
              <Controller
                control={form.control}
                name="glyph"
                render={({ field }) => (
                  <fieldset className="min-w-0">
                    <legend className="text-sm font-medium text-espresso">Icon</legend>
                    <p className="mt-0.5 text-sm text-muted">Shown beside the name in menus and filters.</p>
                    <div className="mt-2 flex min-w-0 flex-wrap gap-2">
                      {CATEGORY_GLYPHS.map((glyph) => {
                        const checked = (field.value ?? "sparkle") === glyph;
                        return (
                          <label
                            key={glyph}
                            className={cn(
                              "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors duration-150 ease-brand",
                              "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-champagne-ink",
                              checked ? "border-deep bg-deep text-ivory" : "border-line-strong bg-white text-cocoa hover:border-espresso hover:text-espresso",
                            )}
                          >
                            <input type="radio" name={field.name} value={glyph} checked={checked} onChange={() => field.onChange(glyph)} onBlur={field.onBlur} className="sr-only" />
                            <CategoryGlyph glyph={glyph} />
                            {GLYPH_LABELS[glyph]}
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                )}
              />
            </FormSection>

            <FormSection title="Search listing" description="How the category page appears in Google and when shared. Leave empty to use the name and description.">
              <FormGrid className="sm:grid-cols-1">
                <div className="grid min-w-0 gap-1">
                  <TextField form={form} name="seoTitle" label="Page title" optional maxLength={70} />
                  <CharCount value={seoTitle ?? ""} max={70} className="justify-self-end" />
                </div>
                <div className="grid min-w-0 gap-1">
                  <TextareaField form={form} name="seoDescription" label="Page description" optional maxLength={170} rows={2} />
                  <CharCount value={seoDescription ?? ""} max={170} className="justify-self-end" />
                </div>
              </FormGrid>
            </FormSection>
          </SheetBody>

          <SheetFooter className="xs:flex-row xs:justify-end">
            <Button variant="ghost" disabled={pending} onClick={() => close(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              {isNew ? "Add category" : "Save category"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
