"use client";

import { EyeOff } from "lucide-react";
import type { ReactNode } from "react";
import { Controller, get, useWatch, type FieldPath, type FieldValues, type UseFormReturn } from "react-hook-form";
import type { MediaImage } from "@/modules/catalog/types";
import type { UploadPurpose } from "@/server/media";
import { cn } from "@/lib/utils";
import { TextField, TextareaField } from "@/components/forms/field";
import { ImageUploader } from "@/components/media/image-uploader";
import { CharCount } from "@/components/admin/catalog/shared";

/** Form pieces shared by the content editors. */

type AnyForm<T extends FieldValues, C, O> = UseFormReturn<T, C, O>;

function Count<T extends FieldValues, C, O>({ form, name, max }: { form: AnyForm<T, C, O>; name: FieldPath<T>; max: number }) {
  const value = useWatch({ control: form.control, name });
  return <CharCount value={typeof value === "string" ? value : ""} max={max} className="ml-1 whitespace-nowrap" />;
}

export interface ContentTextProps<T extends FieldValues, C, O> {
  form: AnyForm<T, C, O>;
  name: FieldPath<T>;
  label: string;
  /** Where the text appears on the site, in plain words. */
  hint?: ReactNode;
  max: number;
  multiline?: boolean;
  rows?: number;
  placeholder?: string;
  /** A field that holds a link: no spell-check or auto-capitalisation. */
  link?: boolean;
  className?: string;
  /** Classes for the text box itself, e.g. a taller limit for long documents. */
  inputClassName?: string;
}

/** A labelled text field with a hint and a running character count. The browser stops typing at the schema's limit. */
export function ContentText<T extends FieldValues, C, O>({ form, name, label, hint, max, multiline, rows, placeholder, link, className, inputClassName }: ContentTextProps<T, C, O>) {
  const fullHint = (
    <>
      {hint ? <span>{hint} </span> : null}
      <Count form={form} name={name} max={max} />
    </>
  );
  if (multiline) {
    return <TextareaField form={form} name={name} label={label} hint={fullHint} rows={rows ?? 3} maxLength={max} placeholder={placeholder} className={className} inputClassName={inputClassName} />;
  }
  return (
    <TextField
      form={form}
      name={name}
      label={label}
      hint={fullHint}
      maxLength={max}
      placeholder={placeholder}
      className={className}
      {...(link ? { autoCapitalize: "none", autoCorrect: "off", spellCheck: false, inputMode: "url" as const } : {})}
    />
  );
}

export interface ImageFieldProps<T extends FieldValues, C, O> {
  form: AnyForm<T, C, O>;
  name: FieldPath<T>;
  label: string;
  hint?: string;
  purpose: UploadPurpose;
  /** Show the crop-focus control (for photos that are cropped on the site). */
  withFocus?: boolean;
  disabled?: boolean;
}

/** One optional photo (`MediaImage | null`), uploaded straight to storage and described for screen readers. */
export function ImageField<T extends FieldValues, C, O>({ form, name, label, hint, purpose, withFocus = true, disabled }: ImageFieldProps<T, C, O>) {
  const error = get(form.formState.errors, name) as { message?: string; alt?: { message?: string } } | undefined;
  const message = error?.message ?? error?.alt?.message;
  return (
    <div className="min-w-0">
      <Controller
        control={form.control}
        name={name}
        render={({ field }) => (
          <ImageUploader<MediaImage>
            purpose={purpose}
            value={field.value ? [field.value as MediaImage] : []}
            onChange={(next) => field.onChange(next[0] ?? null)}
            max={1}
            withAlt
            withFocus={withFocus}
            label={label}
            hint={hint}
            disabled={disabled}
            className="max-w-3xl"
          />
        )}
      />
      {message ? (
        <p role="alert" className="mt-1.5 text-sm font-medium text-danger">
          {message}
        </p>
      ) : null}
    </div>
  );
}

/** Says plainly that a field is kept but the site does not show it (yet). */
export function NotShownNote({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn("flex min-w-0 items-start gap-2 rounded-control bg-ivory-deep px-3 py-2 text-sm text-cocoa", className)}>
      <EyeOff aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span className="min-w-0 break-anywhere">{children}</span>
    </p>
  );
}

/** A labelled group of fields inside an editor panel. */
export function FieldBlock({ title, description, children, className }: { title: string; description?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <fieldset className={cn("m-0 grid min-w-0 gap-4 border-0 p-0", className)}>
      <legend className="mb-2 max-w-full font-semibold break-anywhere text-espresso">{title}</legend>
      {description ? <p className="text-sm text-muted">{description}</p> : null}
      {children}
    </fieldset>
  );
}
