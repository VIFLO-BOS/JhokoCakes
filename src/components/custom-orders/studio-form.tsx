"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, CircleAlert, Store, Truck } from "lucide-react";
import { useCallback, useId, useMemo, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { Controller, useForm, useWatch, type FieldErrors, type Resolver, type UseFormReturn } from "react-hook-form";
import { formatDateKey } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { zodResolver } from "@/lib/zod-resolver";
import { submitInquiry } from "@/modules/custom-orders/actions";
import { CAKE_TYPES, CAKE_TYPE_LABELS, EVENT_TYPES, EVENT_TYPE_LABELS, type CakeType } from "@/modules/custom-orders/types";
import type { BakeryContact } from "@/modules/custom-orders";
import { StepDisc, inlineLink } from "@/components/content/parts";
import { BakeryContactLinks } from "@/components/custom-orders/contact-links";
import { PREFERRED_CONTACT_LABELS } from "@/components/custom-orders/format";
import { StudioReview } from "@/components/custom-orders/studio-review";
import { LAST_STEP, STUDIO_STEPS, asksForTiers, buildStepSchemas, stepOfPath, toInquiryPayload, type StudioField, type StudioValues } from "@/components/custom-orders/studio-steps";
import { ControlledField, FormGrid, TextareaField, TextField } from "@/components/forms/field";
import { FormRootError, applyActionErrors } from "@/components/forms/form";
import { MoneyField } from "@/components/forms/money-input";
import { TagInput } from "@/components/forms/tag-input";
import { ImageUploader } from "@/components/media/image-uploader";
import { PillButton, PillLink } from "@/components/noir/pill-button";
import { Alert } from "@/components/ui/alert";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { toast } from "@/components/ui/toaster";

/**
 * The custom order form (ARCHITECTURE §11.1 step 1): one form in six steps. Every step keeps
 * what was typed when the customer goes back, each step is checked before the next opens, and a
 * problem the server finds sends the customer to the step that holds it.
 */

export type StudioSetup = {
  defaults: { name: string; email: string; phone: string; eventType?: StudioValues["eventType"]; designDescription: string };
  earliestDate: string;
  latestDate: string;
  minNoticeDays: number;
  flavourSuggestions: string[];
  productName: string | null;
  contact: BakeryContact | null;
};

type Sent = { reference: string; path: string; accountPath: string | null; email: string };

const CAKE_TYPE_HINTS: Record<CakeType, string> = {
  tiered: "Two or more stacked tiers",
  single_tier: "One tier, any shape",
  sheet: "A large, flat cake for big groups",
  cupcakes: "Individual cakes, decorated to match",
  dessert_table: "A spread of cakes and treats",
  not_sure: "Tell us what you need and we will suggest",
};

const CONTACT_HINTS: Record<StudioValues["preferredContact"], string> = {
  whatsapp: "Quick messages and photos",
  phone: "We call you",
  email: "Everything in writing",
};

/** Focuses the first control on the step that reports a problem. A radio group focuses its chosen (or first) option. */
function focusFirstProblem(container: HTMLElement | null): void {
  const invalid = container?.querySelector<HTMLElement>("[aria-invalid='true']");
  if (!invalid) return;
  if (invalid.getAttribute("role") === "radiogroup") {
    const radio = invalid.querySelector<HTMLElement>("[role='radio'][data-state='checked']") ?? invalid.querySelector<HTMLElement>("[role='radio']");
    radio?.focus();
    return;
  }
  invalid.focus();
}

/** After the browser has painted: lets a step that just appeared receive focus. */
function afterPaint(callback: () => void): void {
  requestAnimationFrame(() => requestAnimationFrame(callback));
}

function stepsWithErrors(errors: FieldErrors<StudioValues>): Set<number> {
  return new Set(Object.keys(errors).filter((key) => key !== "root").map(stepOfPath));
}

/**
 * One option of a radio group drawn as a card: the whole card is the label, so it is easy to tap.
 * The chosen card has a gold rim and a lighter fill, and also a filled radio dot and a tick, so
 * the choice never rests on colour alone.
 */
function ChoiceCard({ id, value, checked, children }: { id: string; value: string; checked: boolean; children: ReactNode }) {
  return (
    <label
      htmlFor={id}
      className={cn(
        "relative flex min-h-12 min-w-0 cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors duration-200",
        checked ? "border-hair-gold-strong bg-noir-tile" : "border-hair-16 bg-noir-sunken hover:border-hair-35",
      )}
    >
      <RadioGroupItem id={id} value={value} className="mt-0.5 border-hair-35 bg-noir-sunken data-[state=checked]:border-gold-bright [&>span]:bg-gold-bright" />
      <span className="min-w-0 flex-1">{children}</span>
      {checked ? <Check aria-hidden="true" strokeWidth={2} className="mt-0.5 size-5 shrink-0 text-gold-bright" /> : null}
    </label>
  );
}

/** A set of choice cards under one legend, bound to the form. */
function ChoiceField({
  form,
  name,
  legend,
  hint,
  className,
  onChosen,
  children,
}: {
  form: UseFormReturn<StudioValues>;
  name: "eventType" | "cakeType" | "fulfilmentMethod" | "preferredContact";
  legend: string;
  hint?: string;
  className?: string;
  onChosen?: (value: string) => void;
  children: (selected: string) => ReactNode;
}) {
  const id = useId();
  const error = form.formState.errors[name]?.message;
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
  return (
    <fieldset className="min-w-0">
      <legend id={`${id}-legend`} className="max-w-full font-medium break-anywhere text-fg">
        {legend}
        <span aria-hidden="true" className="text-danger">
          {" *"}
        </span>
      </legend>
      {hint ? (
        <p id={`${id}-hint`} className="mt-1 text-sm text-fg-60">
          {hint}
        </p>
      ) : null}
      <Controller
        control={form.control}
        name={name}
        render={({ field }) => (
          <RadioGroup
            ref={field.ref}
            value={field.value}
            onValueChange={(value) => {
              field.onChange(value);
              onChosen?.(value);
              if (form.getFieldState(name).error) void form.trigger(name);
            }}
            aria-labelledby={`${id}-legend`}
            aria-describedby={describedBy}
            aria-invalid={error ? true : undefined}
            aria-required
            className={cn("mt-3", className)}
          >
            {children(field.value)}
          </RadioGroup>
        )}
      />
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-2 text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

export function StudioForm({ setup, signedIn }: { setup: StudioSetup; signedIn: boolean }) {
  const router = useRouter();
  const uid = useId();
  const topRef = useRef<HTMLDivElement>(null);
  const stepRef = useRef(0);
  const [step, setStep] = useState(0);
  const [furthest, setFurthest] = useState(0);
  const [sent, setSent] = useState<Sent | null>(null);
  const [pending, start] = useTransition();

  const schemas = useMemo(() => buildStepSchemas(setup), [setup]);
  const defaults = useMemo<StudioValues>(
    () => ({
      eventType: setup.defaults.eventType ?? "",
      eventDate: "",
      eventTime: "",
      cakeType: "",
      tiers: null,
      servings: null,
      flavours: [],
      designDescription: setup.defaults.designDescription,
      colours: [],
      customText: "",
      images: [],
      budgetMin: null,
      budgetMax: null,
      fulfilmentMethod: "PICKUP",
      deliveryArea: "",
      specialInstructions: "",
      name: setup.defaults.name,
      email: setup.defaults.email,
      phone: setup.defaults.phone,
      preferredContact: "whatsapp",
      company: "",
    }),
    [setup.defaults],
  );

  // Each step is checked against its own schema: the one for the step on screen.
  const resolver = useCallback<Resolver<StudioValues>>(
    async (values, context, options) => {
      const schema = schemas[stepRef.current];
      if (!schema) return { values, errors: {} };
      const result = await zodResolver(schema)(values as never, context, options as never);
      return Object.keys(result.errors).length ? ({ values: {}, errors: result.errors } as never) : { values, errors: {} };
    },
    [schemas],
  );
  const form = useForm<StudioValues>({ defaultValues: defaults, resolver, mode: "onTouched" });
  const { control, formState } = form;
  const cakeType = useWatch({ control, name: "cakeType" });
  const method = useWatch({ control, name: "fulfilmentMethod" });
  const flavours = useWatch({ control, name: "flavours" });
  const eventDateError = formState.errors.eventDate;
  const problemSteps = stepsWithErrors(formState.errors);

  const show = (index: number, focus: "heading" | "problem") => {
    stepRef.current = index;
    setStep(index);
    setFurthest((current) => Math.max(current, index));
    afterPaint(() => {
      topRef.current?.scrollIntoView({ block: "start" });
      if (focus === "problem") focusFirstProblem(topRef.current);
      else document.getElementById(`${uid}-step-title`)?.focus({ preventScroll: true });
    });
  };

  /** Checks one step against its schema and shows its problems. */
  const checkStep = async (index: number): Promise<boolean> => {
    stepRef.current = index;
    const fields = STUDIO_STEPS[index]?.fields ?? [];
    if (fields.length === 0) return true;
    return form.trigger(fields as unknown as StudioField[]);
  };

  const next = async () => {
    const valid = await checkStep(step);
    if (!valid) {
      afterPaint(() => focusFirstProblem(topRef.current));
      return;
    }
    show(Math.min(step + 1, LAST_STEP), "heading");
  };

  const back = () => show(Math.max(step - 1, 0), "heading");

  const send = () => {
    start(async () => {
      // Every step again, in order: the first with a problem is where the customer goes.
      for (let index = 0; index < LAST_STEP; index += 1) {
        if (!(await checkStep(index))) {
          show(index, "problem");
          return;
        }
      }
      stepRef.current = LAST_STEP;
      const values = form.getValues();
      const result = await submitInquiry(toInquiryPayload(values));
      if (!result.ok) {
        toast.error(result.message);
        applyActionErrors(form, result);
        const paths = Object.keys(result.fieldErrors ?? {}).filter((path) => path !== "_form");
        const target = paths.length ? Math.min(...paths.map(stepOfPath)) : LAST_STEP;
        show(target, target === LAST_STEP ? "heading" : "problem");
        return;
      }
      setSent({ ...result.data, email: values.email.trim() });
      afterPaint(() => {
        topRef.current?.scrollIntoView({ block: "start" });
        document.getElementById(`${uid}-sent-title`)?.focus({ preventScroll: true });
      });
    });
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    if (step < LAST_STEP) void next();
    else send();
  };

  const startAgain = () => {
    form.reset(defaults);
    setSent(null);
    setFurthest(0);
    show(0, "heading");
    router.refresh();
  };

  if (sent) {
    return (
      <div ref={topRef} className="min-w-0 scroll-mt-4">
        <section aria-labelledby={`${uid}-sent-title`} className="card-noir glow-foot p-4 2xs:p-6 min-[50.625rem]:p-8">
          <span aria-hidden="true" className="grid size-14 place-items-center rounded-full border border-success/25 bg-success-soft text-success">
            <Check className="size-7" />
          </span>
          <h2 id={`${uid}-sent-title`} tabIndex={-1} className="text-card-title mt-6 text-fg outline-none">
            Your request is with us
          </h2>
          <p className="mt-4 text-lead text-fg-80">
            Your reference is <span className="font-medium break-anywhere text-fg">{sent.reference}</span>. Keep it handy if you contact us.
          </p>
          <h3 className="text-item-title mt-10 text-fg">What happens next</h3>
          <ol className="mt-5 flex flex-col gap-4 text-fg-80">
            {[
              <>
                We have emailed a copy to <span className="font-medium break-anywhere text-fg">{sent.email}</span>, with a private link to your request.
              </>,
              <>We read your request and reply on your request page with any questions or ideas.</>,
              <>When everything is clear, we send a quotation. Accept it and pay the deposit to book your date.</>,
            ].map((text, index) => (
              <li key={index} className="flex gap-3">
                <StepDisc>{index + 1}</StepDisc>
                <span className="min-w-0 pt-0.5">{text}</span>
              </li>
            ))}
          </ol>
          <div className="mt-10 flex flex-col gap-3 xs:flex-row xs:flex-wrap">
            <PillLink href={sent.path}>View your request</PillLink>
            {sent.accountPath ? (
              <PillLink href={sent.accountPath} variant="outline">
                See it in your account
              </PillLink>
            ) : null}
            <PillButton variant="ghost" onClick={startAgain}>
              Start another request
            </PillButton>
          </div>
        </section>
      </div>
    );
  }

  const current = STUDIO_STEPS[step]!;

  return (
    <div ref={topRef} className="min-w-0 scroll-mt-4">
      <nav aria-label="Request steps" className="mb-6">
        <p className="font-medium text-fg-80">
          Step {step + 1} of {STUDIO_STEPS.length}
          <span className="sm:hidden">: {current.title}</span>
        </p>
        {/* Thin gold bars: the steps reached so far. */}
        <div aria-hidden="true" className="mt-3 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${STUDIO_STEPS.length}, minmax(0, 1fr))` }}>
          {STUDIO_STEPS.map((item, index) => (
            <span key={item.key} className={cn("h-1 rounded-full", index <= step ? "bg-gold-bright" : "bg-hair-16")} />
          ))}
        </div>
        <ol className="mt-4 hidden gap-x-2 gap-y-1 sm:grid sm:grid-cols-3 xl:grid-cols-6">
          {STUDIO_STEPS.map((item, index) => {
            const reachable = index <= furthest && index !== step;
            const hasProblem = problemSteps.has(index);
            const content = (
              <>
                {index === step ? (
                  <StepDisc>{index + 1}</StepDisc>
                ) : (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "grid size-7 shrink-0 place-items-center rounded-full border font-display text-sm leading-none font-medium",
                      hasProblem ? "border-danger bg-danger-soft text-danger" : index <= furthest ? "border-hair-gold bg-noir-tile text-fg" : "border-hair-16 text-fg-60",
                    )}
                  >
                    {hasProblem ? "!" : index + 1}
                  </span>
                )}
                <span className="min-w-0 break-anywhere">{item.title}</span>
                {hasProblem ? <span className="sr-only"> (needs attention)</span> : null}
              </>
            );
            return (
              <li key={item.key} className="min-w-0">
                {reachable ? (
                  <button type="button" onClick={() => show(index, hasProblem ? "problem" : "heading")} className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2 text-left text-sm font-medium text-fg-80 transition-colors duration-200 hover:bg-fg/5 hover:text-fg">
                    {content}
                  </button>
                ) : (
                  <span aria-current={index === step ? "step" : undefined} aria-disabled={index > furthest || undefined} className={cn("flex min-h-11 items-center gap-2.5 px-2 text-sm", index === step ? "font-medium text-fg" : "text-fg-60")}>
                    {content}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      <form onSubmit={onSubmit} noValidate aria-labelledby={`${uid}-step-title`} className="min-w-0">
        <section className="card-noir glow-foot min-w-0 p-4 2xs:p-6 min-[50.625rem]:p-8">
          <h2 id={`${uid}-step-title`} tabIndex={-1} className="text-card-title text-fg outline-none">
            <span className="sr-only">
              Step {step + 1} of {STUDIO_STEPS.length}:{" "}
            </span>
            {current.title}
          </h2>
          <p className="mt-2 text-fg-60">{current.description}</p>

          <div className="mt-6 grid min-w-0 gap-6">
            {step === 0 ? (
              <>
                <ChoiceField form={form} name="eventType" legend="What is the occasion?" className="xs:grid-cols-2">
                  {(selected) =>
                    EVENT_TYPES.map((type) => (
                      <ChoiceCard key={type} id={`${uid}-event-${type}`} value={type} checked={selected === type}>
                        <span className="block font-medium break-anywhere text-fg">{EVENT_TYPE_LABELS[type]}</span>
                      </ChoiceCard>
                    ))
                  }
                </ChoiceField>
                <FormGrid>
                  <TextField
                    form={form}
                    name="eventDate"
                    label="Date of your event"
                    type="date"
                    required
                    min={setup.earliestDate}
                    max={setup.latestDate}
                    hint={setup.minNoticeDays > 0 ? `We need at least ${setup.minNoticeDays} days' notice. The earliest date is ${formatDateKey(setup.earliestDate, "medium")}.` : undefined}
                  />
                  <TextField form={form} name="eventTime" label="Time" type="time" optional hint="When the cake should be ready or arrive." />
                </FormGrid>
                {eventDateError ? (
                  <Alert tone="info" title="If your date is sooner">
                    Contact us directly and we will do our best to help.
                    <BakeryContactLinks contact={setup.contact} tone="noir" className="mt-3" />
                  </Alert>
                ) : null}
              </>
            ) : null}

            {step === 1 ? (
              <>
                <ChoiceField
                  form={form}
                  name="cakeType"
                  legend="What kind of cake?"
                  className="xs:grid-cols-2"
                  onChosen={(value) => {
                    if (!asksForTiers(value as StudioValues["cakeType"])) form.setValue("tiers", null);
                  }}
                >
                  {(selected) =>
                    CAKE_TYPES.map((type) => (
                      <ChoiceCard key={type} id={`${uid}-cake-${type}`} value={type} checked={selected === type}>
                        <span className="block font-medium text-fg">{CAKE_TYPE_LABELS[type]}</span>
                        <span className="mt-0.5 block text-sm text-fg-60">{CAKE_TYPE_HINTS[type]}</span>
                      </ChoiceCard>
                    ))
                  }
                </ChoiceField>
                <FormGrid>
                  {asksForTiers(cakeType) ? (
                    <TextField form={form} name="tiers" label="Tiers" type="number" inputMode="numeric" min={1} max={12} optional hint="Leave blank if you are not sure." registerOptions={{ setValueAs: numberOrNull }} />
                  ) : null}
                  <TextField form={form} name="servings" label="Guests to serve" type="number" inputMode="numeric" min={1} max={5000} optional hint="Roughly how many slices you need." registerOptions={{ setValueAs: numberOrNull }} />
                </FormGrid>
                <div className="min-w-0">
                  <ControlledField form={form} name="flavours" label="Flavours" optional hint="Type a flavour and press Enter, or choose from our usual ones below.">
                    {({ field, id, aria }) => (
                      <TagInput id={id} value={field.value} onChange={field.onChange} onBlur={field.onBlur} max={8} placeholder="For example: red velvet" ariaInvalid={aria["aria-invalid"]} ariaDescribedBy={aria["aria-describedby"]} />
                    )}
                  </ControlledField>
                  {setup.flavourSuggestions.length ? (
                    <div className="mt-3">
                      <p id={`${uid}-flavour-ideas`} className="text-sm text-fg-60">
                        Our usual flavours
                      </p>
                      <ul aria-labelledby={`${uid}-flavour-ideas`} className="mt-2 flex flex-wrap gap-2">
                        {setup.flavourSuggestions.map((flavour) => {
                          const chosen = flavours.some((item) => item.toLowerCase() === flavour.toLowerCase());
                          return (
                            <li key={flavour} className="max-w-full">
                              <button
                                type="button"
                                aria-pressed={chosen}
                                disabled={!chosen && flavours.length >= 8}
                                onClick={() =>
                                  form.setValue("flavours", chosen ? flavours.filter((item) => item.toLowerCase() !== flavour.toLowerCase()) : [...flavours, flavour], { shouldDirty: true, shouldValidate: true })
                                }
                                // A chosen flavour has a gold rim, a lighter fill and a tick.
                                className={cn(
                                  "inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-full border px-4 font-medium tracking-[-0.015em] transition-colors duration-200 disabled:opacity-50",
                                  chosen ? "border-hair-gold-strong bg-noir-tile text-fg" : "border-hair-16 bg-fg/5 text-fg-80 not-disabled:hover:border-gold-shade",
                                )}
                              >
                                {chosen ? <Check className="size-4 shrink-0 text-gold-bright" aria-hidden="true" /> : null}
                                <span className="min-w-0 break-anywhere">{flavour}</span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ) : null}
                </div>
              </>
            ) : null}

            {step === 2 ? (
              <>
                <TextareaField
                  form={form}
                  name="designDescription"
                  label="Describe your cake"
                  required
                  rows={6}
                  maxLength={3000}
                  hint="The theme, shape, style and decorations. Mention anything you have seen and liked."
                  placeholder="For example: a two-tier white cake with fresh pink roses cascading down one side, and a gold topper."
                />
                <ControlledField form={form} name="colours" label="Colours" optional hint="Press Enter after each colour.">
                  {({ field, id, aria }) => (
                    <TagInput id={id} value={field.value} onChange={field.onChange} onBlur={field.onBlur} max={8} placeholder="For example: blush pink" ariaInvalid={aria["aria-invalid"]} ariaDescribedBy={aria["aria-describedby"]} />
                  )}
                </ControlledField>
                <TextField form={form} name="customText" label="Wording on the cake" optional maxLength={200} hint="Exactly as it should appear, for example: Happy 30th, Tolu" />
                <div className="min-w-0">
                  <Controller
                    control={control}
                    name="images"
                    render={({ field }) => (
                      <ImageUploader
                        purpose="inquiry"
                        value={field.value}
                        onChange={field.onChange}
                        max={5}
                        label="Reference photos (optional)"
                        hint="Up to five photos: JPEG, PNG, WebP or HEIC, 8 MB each. Only you and our team can see them."
                      />
                    )}
                  />
                  {formState.errors.images?.message ? (
                    <p role="alert" className="mt-2 text-sm font-medium text-danger">
                      {formState.errors.images.message}
                    </p>
                  ) : null}
                </div>
              </>
            ) : null}

            {step === 3 ? (
              <>
                <fieldset className="min-w-0">
                  <legend className="font-medium text-fg">Your budget</legend>
                  <p className="mt-1 text-sm text-fg-60">Optional. A range helps us suggest what is possible; leave it blank if you would rather we advise.</p>
                  <FormGrid className="mt-4">
                    <MoneyField form={form} name="budgetMin" label="From" optional placeholder="50,000" />
                    <MoneyField form={form} name="budgetMax" label="Up to" optional placeholder="80,000" />
                  </FormGrid>
                </fieldset>
                <ChoiceField form={form} name="fulfilmentMethod" legend="Delivery or pickup?" className="xs:grid-cols-2">
                  {(selected) => (
                    <>
                      <ChoiceCard id={`${uid}-pickup`} value="PICKUP" checked={selected === "PICKUP"}>
                        <span className="flex items-center gap-2 font-medium text-fg">
                          <Store className="size-[1.125rem] shrink-0 text-gold-bright" strokeWidth={1.5} aria-hidden="true" />
                          Pickup
                        </span>
                        <span className="mt-0.5 block text-sm text-fg-60">Collect it from our kitchen</span>
                      </ChoiceCard>
                      <ChoiceCard id={`${uid}-delivery`} value="DELIVERY" checked={selected === "DELIVERY"}>
                        <span className="flex items-center gap-2 font-medium text-fg">
                          <Truck className="size-[1.125rem] shrink-0 text-gold-bright" strokeWidth={1.5} aria-hidden="true" />
                          Delivery
                        </span>
                        <span className="mt-0.5 block text-sm text-fg-60">We bring it to your venue; the fee is in your quotation</span>
                      </ChoiceCard>
                    </>
                  )}
                </ChoiceField>
                {method === "DELIVERY" ? (
                  <TextField form={form} name="deliveryArea" label="Where should we deliver?" required autoComplete="address-level2" maxLength={160} hint="The area or venue, for example: Lekki Phase 1, Lagos" />
                ) : null}
                <TextareaField
                  form={form}
                  name="specialInstructions"
                  label="Anything else we should know?"
                  optional
                  rows={3}
                  maxLength={2000}
                  hint="Allergies, dietary needs, a surprise to keep quiet, venue access."
                />
              </>
            ) : null}

            {step === 4 ? (
              <>
                {signedIn ? (
                  <p className="text-fg-80">We have filled in your account details. Change them if this request is for someone else.</p>
                ) : (
                  <p className="text-fg-80">
                    You do not need an account. If you have one,{" "}
                    <Link href="/login?next=%2Fcustom-order" className={inlineLink}>
                      sign in
                    </Link>{" "}
                    to keep your requests together. What you have entered here is not saved if you leave.
                  </p>
                )}
                <FormGrid>
                  <TextField form={form} name="name" label="Full name" required autoComplete="name" maxLength={80} className="sm:col-span-2" />
                  <TextField form={form} name="email" label="Email" type="email" required autoComplete="email" inputMode="email" spellCheck={false} maxLength={120} />
                  <TextField form={form} name="phone" label="Phone" type="tel" required autoComplete="tel" inputMode="tel" maxLength={20} hint="Example: 0803 123 4567" />
                </FormGrid>
                <ChoiceField form={form} name="preferredContact" legend="How should we contact you?" className="xs:grid-cols-3">
                  {(selected) =>
                    (["whatsapp", "phone", "email"] as const).map((way) => (
                      <ChoiceCard key={way} id={`${uid}-contact-${way}`} value={way} checked={selected === way}>
                        <span className="block font-medium text-fg">{PREFERRED_CONTACT_LABELS[way]}</span>
                        <span className="mt-0.5 block text-sm text-fg-60">{CONTACT_HINTS[way]}</span>
                      </ChoiceCard>
                    ))
                  }
                </ChoiceField>
                <div aria-hidden="true" className="sr-only">
                  <label htmlFor={`${uid}-company`}>Company (leave this empty)</label>
                  <input id={`${uid}-company`} type="text" tabIndex={-1} autoComplete="off" {...form.register("company")} />
                </div>
              </>
            ) : null}

            {step === LAST_STEP ? (
              <>
                <StudioReview values={form.getValues()} onChange={(index) => show(index, "heading")} />
                {problemSteps.size > 0 && [...problemSteps].some((index) => index < LAST_STEP) ? (
                  <Alert tone="danger" role="alert" icon={<CircleAlert aria-hidden="true" className="size-5" />}>
                    Some details need another look. Use the steps above to fix them.
                  </Alert>
                ) : null}
                <FormRootError form={form} />
              </>
            ) : null}
          </div>

          <div className="mt-8 flex flex-col gap-3 border-t border-hair-10 pt-6 xs:flex-row-reverse xs:items-center xs:justify-between">
            {step < LAST_STEP ? (
              <PillButton type="submit">Continue</PillButton>
            ) : (
              <PillButton type="submit" disabled={pending} aria-busy={pending || undefined}>
                {pending ? "Sending your request" : "Send my request"}
              </PillButton>
            )}
            {step > 0 ? (
              <PillButton variant="ghost" onClick={back} disabled={pending}>
                Back
              </PillButton>
            ) : null}
          </div>
        </section>
      </form>
    </div>
  );
}

/** Empty number inputs hold null, which the request schema expects for "not given". */
function numberOrNull(value: unknown): number | null {
  if (value === "" || value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isNaN(number) ? Number.NaN : number;
}
