"use client";

import { useId, type ReactElement, type ReactNode } from "react";
import {
  Controller,
  get,
  type ControllerRenderProps,
  type FieldErrors,
  type FieldPath,
  type FieldValues,
  type FormState,
  type RegisterOptions,
  type UseFormReturn,
} from "react-hook-form";
import { Checkbox } from "@/components/ui/checkbox";
import { Input, type InputProps } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, type NativeSelectProps } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { Textarea, type TextareaProps } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

// ── Layout pieces ───────────────────────────────────────────────────────────

export interface FieldAria {
  "aria-describedby"?: string;
  "aria-invalid"?: true;
}

/**
 * The aria attributes for a control placed inside `<Field htmlFor={id}>`. Spread them on the control,
 * together with `id={id}`, so its hint and error are announced with it:
 *
 *   <Field label="Delivery note" htmlFor="note" hint={hint} error={error}>
 *     <Textarea id="note" {...fieldAria("note", { hint, error })} />
 *   </Field>
 *
 * The `*Field` components below do all of this themselves.
 */
export function fieldAria(id: string, state: { hint?: unknown; error?: unknown }): FieldAria {
  const describedBy = [state.hint ? `${id}-hint` : null, state.error ? `${id}-error` : null].filter(Boolean).join(" ");
  return { "aria-describedby": describedBy || undefined, "aria-invalid": state.error ? true : undefined };
}

function FieldErrorText({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={`${id}-error`} role="alert" className="text-sm font-medium text-danger">
      {children}
    </p>
  );
}

function FieldHintText({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={`${id}-hint`} className="text-sm text-muted">
      {children}
    </p>
  );
}

export interface FieldProps {
  label: ReactNode;
  /** The control's id. The hint and error get the ids `${htmlFor}-hint` and `${htmlFor}-error`. */
  htmlFor: string;
  hint?: ReactNode;
  error?: ReactNode;
  /** Marks the label with an asterisk. Also set `aria-required` on the control. */
  required?: boolean;
  /** Shows a quiet "Optional" tag beside the label. */
  optional?: boolean;
  children: ReactNode;
  className?: string;
}

export function Field({ label, htmlFor, hint, error, required, optional, children, className }: FieldProps) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3">
        <Label htmlFor={htmlFor}>
          {label}
          {required ? (
            <span aria-hidden="true" className="text-danger">
              {" *"}
            </span>
          ) : null}
        </Label>
        {optional ? <span className="text-xs text-muted [html:has([data-theme=noir])_&]:text-sm">Optional</span> : null}
      </div>
      {children}
      {hint ? <FieldHintText id={htmlFor}>{hint}</FieldHintText> : null}
      {error ? <FieldErrorText id={htmlFor}>{error}</FieldErrorText> : null}
    </div>
  );
}

export interface FieldGroupProps {
  legend: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** A set of related controls (radio choices, an address) under one legend. */
export function FieldGroup({ legend, description, children, className }: FieldGroupProps) {
  return (
    <fieldset className={cn("min-w-0", className)}>
      <legend className="max-w-full font-semibold break-anywhere text-espresso">{legend}</legend>
      {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
      <div className="mt-4 grid min-w-0 gap-4">{children}</div>
    </fieldset>
  );
}

/** One field per row; two columns from 640px. Give a field `className="sm:col-span-2"` to span both. */
export function FormGrid({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2", className)}>{children}</div>;
}

// ── Fields bound to a React Hook Form ───────────────────────────────────────

/** The first message stored for a field. For a list field with no message of its own, the first item's message. */
function fieldErrorMessage<TValues extends FieldValues>(errors: FieldErrors<TValues>, name: FieldPath<TValues>): string | undefined {
  const error = get(errors, name) as { message?: unknown } | ({ message?: unknown } | undefined)[] | undefined;
  if (!error) return undefined;
  const candidate = Array.isArray(error) ? error.find((item) => typeof item?.message === "string") : error;
  return typeof candidate?.message === "string" ? candidate.message : undefined;
}

function useFieldWiring<TValues extends FieldValues>(
  form: { formState: FormState<TValues> },
  name: FieldPath<TValues>,
  hint: ReactNode,
  idOverride: string | undefined,
) {
  const generatedId = useId();
  const id = idOverride ?? generatedId;
  const error = fieldErrorMessage(form.formState.errors, name);
  return { id, error, aria: fieldAria(id, { hint, error }) };
}

function toNumberOrUndefined(value: unknown): number | undefined {
  if (value === "" || value === null || value === undefined) return undefined;
  const number = Number(value);
  return Number.isNaN(number) ? undefined : number;
}

interface BoundFieldProps<TValues extends FieldValues, TContext, TOutput> {
  /** The object returned by `useZodForm` (or `useForm`). */
  form: UseFormReturn<TValues, TContext, TOutput>;
  /** Dot path of the value, e.g. `"email"` or `"variants.0.label"`. */
  name: FieldPath<TValues>;
  label: ReactNode;
  hint?: ReactNode;
  required?: boolean;
  optional?: boolean;
  /** Classes for the field wrapper (grid placement, spacing). */
  className?: string;
  /** Overrides the generated control id. */
  id?: string;
}

type ControlOverrides = "form" | "name" | "id" | "className" | "required" | "value" | "defaultValue" | "onChange" | "onBlur" | "children";

export interface TextFieldProps<TValues extends FieldValues, TContext = unknown, TOutput = TValues>
  extends BoundFieldProps<TValues, TContext, TOutput>,
    Omit<InputProps, ControlOverrides> {
  /** Extra `register` options: `onChange`, `setValueAs`, `deps`… */
  registerOptions?: RegisterOptions<TValues, FieldPath<TValues>>;
  /** Classes for the input itself. */
  inputClassName?: string;
}

/**
 * A labelled text input. `type="number"` stores a number (or `undefined` when empty) rather than a string,
 * so it validates against `z.number()`.
 */
export function TextField<TValues extends FieldValues, TContext = unknown, TOutput = TValues>({
  form,
  name,
  label,
  hint,
  required,
  optional,
  className,
  id: idOverride,
  registerOptions,
  inputClassName,
  type,
  ...inputProps
}: TextFieldProps<TValues, TContext, TOutput>) {
  const { id, error, aria } = useFieldWiring(form, name, hint, idOverride);
  const options: RegisterOptions<TValues, FieldPath<TValues>> | undefined =
    type === "number" ? { setValueAs: toNumberOrUndefined, ...registerOptions } : registerOptions;

  return (
    <Field label={label} htmlFor={id} hint={hint} error={error} required={required} optional={optional} className={className}>
      <Input id={id} type={type} aria-required={required || undefined} className={inputClassName} {...inputProps} {...aria} {...form.register(name, options)} />
    </Field>
  );
}

export interface TextareaFieldProps<TValues extends FieldValues, TContext = unknown, TOutput = TValues>
  extends BoundFieldProps<TValues, TContext, TOutput>,
    Omit<TextareaProps, ControlOverrides> {
  registerOptions?: RegisterOptions<TValues, FieldPath<TValues>>;
  /** Classes for the textarea itself. */
  inputClassName?: string;
}

export function TextareaField<TValues extends FieldValues, TContext = unknown, TOutput = TValues>({
  form,
  name,
  label,
  hint,
  required,
  optional,
  className,
  id: idOverride,
  registerOptions,
  inputClassName,
  ...textareaProps
}: TextareaFieldProps<TValues, TContext, TOutput>) {
  const { id, error, aria } = useFieldWiring(form, name, hint, idOverride);

  return (
    <Field label={label} htmlFor={id} hint={hint} error={error} required={required} optional={optional} className={className}>
      <Textarea id={id} aria-required={required || undefined} className={inputClassName} {...textareaProps} {...aria} {...form.register(name, registerOptions)} />
    </Field>
  );
}

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectFieldProps<TValues extends FieldValues, TContext = unknown, TOutput = TValues>
  extends BoundFieldProps<TValues, TContext, TOutput>,
    Omit<NativeSelectProps, ControlOverrides | "wrapperClassName"> {
  options: readonly SelectOption[];
  /** Adds an empty first choice with this text, e.g. "Choose a zone". Its value is `""`. */
  placeholder?: string;
  registerOptions?: RegisterOptions<TValues, FieldPath<TValues>>;
}

/** A labelled native select. */
export function SelectField<TValues extends FieldValues, TContext = unknown, TOutput = TValues>({
  form,
  name,
  label,
  hint,
  required,
  optional,
  className,
  id: idOverride,
  options,
  placeholder,
  registerOptions,
  ...selectProps
}: SelectFieldProps<TValues, TContext, TOutput>) {
  const { id, error, aria } = useFieldWiring(form, name, hint, idOverride);

  return (
    <Field label={label} htmlFor={id} hint={hint} error={error} required={required} optional={optional} className={className}>
      <NativeSelect id={id} aria-required={required || undefined} {...selectProps} {...aria} {...form.register(name, registerOptions)}>
        {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
      </NativeSelect>
    </Field>
  );
}

export interface ToggleFieldProps<TValues extends FieldValues, TContext = unknown, TOutput = TValues>
  extends Omit<BoundFieldProps<TValues, TContext, TOutput>, "required" | "optional"> {
  disabled?: boolean;
}

/** A checkbox with its label (and hint) beside it. The value is a boolean. */
export function CheckboxField<TValues extends FieldValues, TContext = unknown, TOutput = TValues>({
  form,
  name,
  label,
  hint,
  className,
  id: idOverride,
  disabled,
}: ToggleFieldProps<TValues, TContext, TOutput>) {
  const { id, error, aria } = useFieldWiring(form, name, hint, idOverride);

  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)}>
      <div className="flex min-w-0 items-start gap-3 py-1.5">
        <Controller
          control={form.control}
          name={name}
          render={({ field }) => (
            <Checkbox
              id={id}
              ref={field.ref}
              name={field.name}
              checked={Boolean(field.value)}
              onCheckedChange={(checked) => field.onChange(checked === true)}
              onBlur={field.onBlur}
              disabled={disabled}
              {...aria}
            />
          )}
        />
        <div className="min-w-0">
          <Label htmlFor={id} className="leading-5">
            {label}
          </Label>
          {hint ? <FieldHintText id={id}>{hint}</FieldHintText> : null}
        </div>
      </div>
      {error ? <FieldErrorText id={id}>{error}</FieldErrorText> : null}
    </div>
  );
}

/** A switch on the right with its label (and hint) on the left. The value is a boolean. */
export function SwitchField<TValues extends FieldValues, TContext = unknown, TOutput = TValues>({
  form,
  name,
  label,
  hint,
  className,
  id: idOverride,
  disabled,
}: ToggleFieldProps<TValues, TContext, TOutput>) {
  const { id, error, aria } = useFieldWiring(form, name, hint, idOverride);

  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)}>
      <div className="flex min-w-0 items-start justify-between gap-4 py-1.5">
        <div className="min-w-0">
          <Label htmlFor={id} className="leading-6">
            {label}
          </Label>
          {hint ? <FieldHintText id={id}>{hint}</FieldHintText> : null}
        </div>
        <Controller
          control={form.control}
          name={name}
          render={({ field }) => (
            <Switch
              id={id}
              ref={field.ref}
              name={field.name}
              checked={Boolean(field.value)}
              onCheckedChange={field.onChange}
              onBlur={field.onBlur}
              disabled={disabled}
              {...aria}
            />
          )}
        />
      </div>
      {error ? <FieldErrorText id={id}>{error}</FieldErrorText> : null}
    </div>
  );
}

export interface ControlledFieldProps<TValues extends FieldValues, TName extends FieldPath<TValues>, TContext = unknown, TOutput = TValues>
  extends Omit<BoundFieldProps<TValues, TContext, TOutput>, "name"> {
  name: TName;
  /** Renders the control. Give it `id`, spread `aria`, and connect `field.value` / `field.onChange`. */
  children: (control: { field: ControllerRenderProps<TValues, TName>; id: string; aria: FieldAria; invalid: boolean }) => ReactElement;
}

/**
 * A labelled field around any controlled input that has no `*Field` of its own
 * (`TagInput`, `TimeInput`, `QuantityStepper`, the Radix `Select`, a `RadioGroup`):
 *
 *   <ControlledField form={form} name="tags" label="Tags">
 *     {({ field, id }) => <TagInput id={id} value={field.value} onChange={field.onChange} />}
 *   </ControlledField>
 */
export function ControlledField<TValues extends FieldValues, TName extends FieldPath<TValues>, TContext = unknown, TOutput = TValues>({
  form,
  name,
  label,
  hint,
  required,
  optional,
  className,
  id: idOverride,
  children,
}: ControlledFieldProps<TValues, TName, TContext, TOutput>) {
  const { id, error, aria } = useFieldWiring(form, name, hint, idOverride);

  return (
    <Field label={label} htmlFor={id} hint={hint} error={error} required={required} optional={optional} className={className}>
      <Controller control={form.control} name={name} render={({ field }) => children({ field, id, aria, invalid: Boolean(error) })} />
    </Field>
  );
}
