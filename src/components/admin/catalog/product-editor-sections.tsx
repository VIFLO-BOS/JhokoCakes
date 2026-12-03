"use client";

import { Controller, useWatch } from "react-hook-form";
import { slugify } from "@/lib/utils";
import { AVAILABILITY_MODES, PRODUCT_TYPE_LABELS, PRODUCT_TYPES, type AvailabilityMode } from "@/modules/catalog/types";
import { ControlledField, FormGrid, SelectField, SwitchField, TextField, TextareaField } from "@/components/forms/field";
import { TagInput } from "@/components/forms/tag-input";
import { ImageUploader } from "@/components/media/image-uploader";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CharCount, FormSection } from "@/components/admin/catalog/shared";
import { ProductPicker } from "@/components/admin/catalog/product-picker";
import type { CategoryOption, ProductForm, ProductOption, ZoneOption } from "@/components/admin/catalog/product-form";

const TYPE_OPTIONS = PRODUCT_TYPES.map((type) => ({ value: type, label: PRODUCT_TYPE_LABELS[type] }));

const MODE_LABELS: Record<AvailabilityMode, string> = {
  made_to_order: "Made to order",
  stocked: "Stocked (count units per size)",
  unavailable: "Not available for now",
};

// ─────────────────────────────── Basics ───────────────────────────────

export function BasicsSection({ form, categories, slugAuto, setSlugAuto, isNew }: { form: ProductForm; categories: CategoryOption[]; slugAuto: boolean; setSlugAuto: (auto: boolean) => void; isNew: boolean }) {
  const slug = useWatch({ control: form.control, name: "slug" }) ?? "";
  const tagline = useWatch({ control: form.control, name: "tagline" }) ?? "";
  const shortDescription = useWatch({ control: form.control, name: "shortDescription" }) ?? "";
  const typeTouched = Boolean(form.formState.dirtyFields.type);

  return (
    <FormGrid>
      <TextField
        form={form}
        name="name"
        label="Name"
        required
        maxLength={120}
        className="sm:col-span-2"
        registerOptions={{
          onChange: (event: { target: { value: string } }) => {
            if (slugAuto) form.setValue("slug", slugify(event.target.value), { shouldDirty: true, shouldValidate: Boolean(form.formState.errors.slug) });
          },
        }}
      />
      <TextField
        form={form}
        name="slug"
        label="Web address"
        maxLength={80}
        autoComplete="off"
        className="sm:col-span-2"
        hint={
          <>
            <span className="break-anywhere">/product/{slug || "…"}</span>
            {isNew ? " Filled in from the name; you can change it." : " Old addresses keep working: they redirect to the new one."}
          </>
        }
        registerOptions={{ onChange: () => setSlugAuto(false) }}
      />
      <TextField form={form} name="tagline" label="Tagline" optional maxLength={120} className="sm:col-span-2" hint={<CharCount value={tagline} max={120} />} placeholder="One line under the name" />
      <TextareaField form={form} name="shortDescription" label="Short description" optional maxLength={240} rows={2} className="sm:col-span-2" hint={<>Shown on product cards. <CharCount value={shortDescription} max={240} /></>} />
      <TextareaField form={form} name="description" label="Full description" optional maxLength={6000} rows={8} className="sm:col-span-2" hint="Plain text. Leave a blank line between paragraphs." />
      <SelectField
        form={form}
        name="categoryId"
        label="Category"
        required
        placeholder={categories.length ? "Choose a category" : "Create a category first"}
        options={categories.map((category) => ({ value: category.id, label: category.name }))}
        registerOptions={{
          onChange: (event: { target: { value: string } }) => {
            // A new product follows its category's usual type until someone picks a type.
            if (!isNew || typeTouched) return;
            const category = categories.find((option) => option.id === event.target.value);
            if (category) form.setValue("type", category.defaultProductType);
          },
        }}
      />
      <SelectField form={form} name="type" label="Type" required options={TYPE_OPTIONS} hint="Decides which size details are asked for." />
    </FormGrid>
  );
}

// ─────────────────────────────── Photos ───────────────────────────────

export function PhotosSection({ form }: { form: ProductForm }) {
  const error = form.formState.errors.images?.message ?? form.formState.errors.images?.root?.message;
  return (
    <div className="grid gap-2">
      <Controller
        control={form.control}
        name="images"
        render={({ field }) => (
          <ImageUploader
            purpose="product"
            value={field.value ?? []}
            onChange={field.onChange}
            max={12}
            withAlt
            withFocus
            sortable
            label="Photos"
            hint="Up to 12. The first is the main photo on cards. Describe each one for people using screen readers. A product needs at least one photo before it can be published."
          />
        )}
      />
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

// ─────────────────────────────── Availability ───────────────────────────────

function DateField({ form, name, label, hint }: { form: ProductForm; name: "availability.availableFrom" | "availability.availableUntil"; label: string; hint?: string }) {
  return (
    <ControlledField form={form} name={name} label={label} optional hint={hint}>
      {({ field, id, aria }) => <Input id={id} type="date" value={field.value ?? ""} onChange={(event) => field.onChange(event.target.value || null)} onBlur={field.onBlur} ref={field.ref} {...aria} />}
    </ControlledField>
  );
}

export function AvailabilitySection({ form }: { form: ProductForm }) {
  const mode = useWatch({ control: form.control, name: "availability.mode" });
  return (
    <div className="grid min-w-0 gap-6">
      <FormGrid>
        <SelectField form={form} name="availability.mode" label="How it is sold" options={AVAILABILITY_MODES.map((value) => ({ value, label: MODE_LABELS[value] }))} hint={mode === "unavailable" ? "Shown in the shop but cannot be ordered." : mode === "stocked" ? "Each size has a count; it sells out at zero." : "No count; limited by notice and delivery windows."} />
        {mode === "stocked" ? <TextField form={form} name="availability.lowStockThreshold" label="Low-stock warning at" type="number" inputMode="numeric" min={0} step={1} hint="Units per size. Staff see a warning at or below this." /> : null}
        <TextField form={form} name="availability.leadTimeHours" label="Notice needed (hours)" type="number" inputMode="numeric" min={0} step={1} hint="How far ahead it must be ordered. 24 means the next day at the earliest." />
        <div className="flex items-end">
          <SwitchField form={form} name="availability.sameDayEligible" label="Can be ordered for the same day" hint="Only while same-day ordering is open in settings." className="w-full" />
        </div>
      </FormGrid>
      <FormSection title="Quantity per order">
        <div className="grid min-w-0 grid-cols-1 gap-4 xs:grid-cols-3">
          <TextField form={form} name="availability.minQty" label="Minimum" type="number" inputMode="numeric" min={1} step={1} />
          <TextField form={form} name="availability.maxQty" label="Maximum" type="number" inputMode="numeric" min={1} step={1} />
          <TextField form={form} name="availability.qtyStep" label="In steps of" type="number" inputMode="numeric" min={1} step={1} />
        </div>
      </FormSection>
      <FormSection title="Seasonal dates" description="Leave both empty to sell all year. Outside these dates the product shows as unavailable.">
        <FormGrid>
          <DateField form={form} name="availability.availableFrom" label="Available from" />
          <DateField form={form} name="availability.availableUntil" label="Available until" />
        </FormGrid>
      </FormSection>
    </div>
  );
}

// ─────────────────────────────── Fulfilment ───────────────────────────────

export function FulfilmentSection({ form, zones }: { form: ProductForm; zones: ZoneOption[] }) {
  const delivery = useWatch({ control: form.control, name: "fulfilment.delivery" });
  const error = form.formState.errors.fulfilment?.message ?? form.formState.errors.fulfilment?.root?.message;
  return (
    <div className="grid min-w-0 gap-6">
      <div className="grid min-w-0 gap-1 sm:max-w-md">
        <SwitchField form={form} name="fulfilment.pickup" label="Can be picked up" />
        <SwitchField form={form} name="fulfilment.delivery" label="Can be delivered" />
        {error ? (
          <p role="alert" className="text-sm font-medium text-danger">
            {error}
          </p>
        ) : null}
      </div>
      {delivery !== false ? (
        <Controller
          control={form.control}
          name="fulfilment.excludedZoneIds"
          render={({ field }) => {
            const value = field.value ?? [];
            return (
              <fieldset className="min-w-0">
                <legend className="font-semibold text-espresso">Delivery zones it cannot go to</legend>
                <p className="mt-1 text-sm text-muted">Tick zones that are too far for this product, for example tiered cakes that cannot travel far.</p>
                {zones.length === 0 ? (
                  <p className="mt-3 text-sm text-muted">No delivery zones are set up yet.</p>
                ) : (
                  <div className="mt-3 grid min-w-0 gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
                    {zones.map((zone) => {
                      const id = `zone-${zone.id}`;
                      return (
                        <div key={zone.id} className="flex min-h-11 min-w-0 items-center gap-3">
                          <Checkbox id={id} checked={value.includes(zone.id)} onCheckedChange={(checked) => field.onChange(checked === true ? [...value, zone.id] : value.filter((other) => other !== zone.id))} />
                          <Label htmlFor={id} className="font-normal break-anywhere">
                            {zone.name}
                            {zone.isActive ? null : <span className="text-muted"> (inactive)</span>}
                          </Label>
                        </div>
                      );
                    })}
                  </div>
                )}
              </fieldset>
            );
          }}
        />
      ) : null}
    </div>
  );
}

// ─────────────────────────────── Details ───────────────────────────────

function TagsField({ form, name, label, hint, max, placeholder }: { form: ProductForm; name: "ingredients" | "allergens" | "dietaryTags" | "tags"; label: string; hint: string; max: number; placeholder: string }) {
  return (
    <ControlledField form={form} name={name} label={label} hint={hint} optional>
      {({ field, id, aria }) => (
        <TagInput id={id} value={field.value ?? []} onChange={field.onChange} onBlur={field.onBlur} max={max} placeholder={placeholder} ariaInvalid={aria["aria-invalid"]} ariaDescribedBy={aria["aria-describedby"]} />
      )}
    </ControlledField>
  );
}

export function DetailsSection({ form }: { form: ProductForm }) {
  return (
    <div className="grid min-w-0 gap-4">
      <TagsField form={form} name="ingredients" label="Ingredients" hint="Press Enter or type a comma after each one." max={60} placeholder="e.g. Butter" />
      <TagsField form={form} name="allergens" label="Allergens" hint="Listed on the product page. Be complete." max={30} placeholder="e.g. Wheat" />
      <TagsField form={form} name="dietaryTags" label="Dietary notes" hint="e.g. Vegetarian, Contains alcohol." max={20} placeholder="e.g. Vegetarian" />
      <TagsField form={form} name="tags" label="Search tags" hint="Extra words customers might search for." max={30} placeholder="e.g. birthday" />
      <TextareaField form={form} name="storageNote" label="Storage advice" optional maxLength={400} rows={3} placeholder="e.g. Keep refrigerated and eat within three days." />
    </div>
  );
}

// ─────────────────────────────── Merchandising ───────────────────────────────

export function MerchandisingSection({ form, products, currentId }: { form: ProductForm; products: ProductOption[]; currentId: string | null }) {
  const exclude = currentId ? [currentId] : [];
  return (
    <div className="grid min-w-0 gap-6">
      <FormSection title="Badges" description="Shown on product cards and used by the homepage and shop filters.">
        <div className="grid min-w-0 gap-1 sm:grid-cols-2 sm:gap-x-8">
          <SwitchField form={form} name="badges.bestseller" label="Bestseller" />
          <SwitchField form={form} name="badges.isNew" label="New" />
          <SwitchField form={form} name="badges.featured" label="Featured" />
          <SwitchField form={form} name="badges.limited" label="Limited edition" />
        </div>
      </FormSection>
      <Controller
        control={form.control}
        name="relatedProductIds"
        render={({ field, fieldState }) => (
          <ProductPicker label="You may also like" hint="Shown under the product. If you choose fewer than four, others from the same category fill the row." value={field.value ?? []} onChange={field.onChange} options={products} max={12} exclude={exclude} error={fieldState.error?.message} />
        )}
      />
      <Controller
        control={form.control}
        name="boughtTogetherIds"
        render={({ field, fieldState }) => (
          <ProductPicker label="Often ordered together" hint="Suggested as add-ons, for example drinks with a cake." value={field.value ?? []} onChange={field.onChange} options={products} max={6} exclude={exclude} error={fieldState.error?.message} />
        )}
      />
      <SwitchField form={form} name="quoteOnly" label="Sold by quotation only" hint="Customers cannot add it to the cart; they are sent to request a quote." className="sm:max-w-xl" />
    </div>
  );
}

// ─────────────────────────────── Search listing ───────────────────────────────

export function SeoSection({ form }: { form: ProductForm }) {
  const [seoTitle, seoDescription, name, shortDescription, slug] = useWatch({ control: form.control, name: ["seoTitle", "seoDescription", "name", "shortDescription", "slug"] });
  const title = (seoTitle || name || "Product name").trim();
  const description = (seoDescription || shortDescription || "").trim();
  return (
    <div className="grid min-w-0 gap-6">
      <FormGrid>
        <TextField form={form} name="seoTitle" label="Title in search results" optional maxLength={70} className="sm:col-span-2" hint={<>Leave empty to use the product name. <CharCount value={seoTitle ?? ""} max={60} /> recommended</>} />
        <TextareaField form={form} name="seoDescription" label="Description in search results" optional maxLength={170} rows={3} className="sm:col-span-2" hint={<>Leave empty to use the short description. <CharCount value={seoDescription ?? ""} max={155} /> recommended</>} />
      </FormGrid>
      <div className="min-w-0 rounded-panel border border-line bg-ivory p-4">
        <p className="text-eyebrow text-muted">Preview</p>
        <p className="mt-2 text-sm break-anywhere text-success">/product/{slug || "…"}</p>
        <p className="mt-0.5 text-lg leading-snug font-medium break-anywhere text-info">{title}</p>
        <p className="mt-1 line-clamp-3 text-sm break-anywhere text-cocoa">{description || "No description yet."}</p>
      </div>
    </div>
  );
}
