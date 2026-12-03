"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, ChevronDown, Lock, MapPin, Store, Truck } from "lucide-react";
import { useEffect, useId, useRef, useState, useTransition, type ReactNode } from "react";
import { useWatch, type FieldErrors } from "react-hook-form";
import type { z } from "zod";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { loadCheckoutOptions, submitOrder } from "@/modules/checkout/actions";
import { checkoutInputSchema, type CheckoutAddress, type CheckoutOptions, type ScheduleQuery } from "@/modules/checkout/types";
import type { Address } from "@/modules/customers/types";
import { ArrowButton } from "@/components/brand/arrow-button";
import { CheckoutSummary } from "@/components/checkout/checkout-summary";
import { ChoiceCard } from "@/components/checkout/choice-card";
import { CheckboxField, FormGrid, SelectField, TextareaField, TextField } from "@/components/forms/field";
import { FormRootError, applyActionErrors, useZodForm } from "@/components/forms/form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { RadioGroup } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toaster";

/**
 * The checkout form (ARCHITECTURE §10.1–10.2). It sends selections only: the fee, the dates, the
 * time windows and every total shown here come back from the server, and the server prices the
 * order again when it is placed.
 */

export type ZoneChoice = { id: string; name: string; fee: number; minOrder: number; freeDeliveryAbove: number | null; areas: string[] };
export type PickupChoice = { id: string; name: string; address: string; instructions: string };

type Method = "DELIVERY" | "PICKUP";
type FormInput = z.input<typeof checkoutInputSchema>;
type Problem = { message: string; tone: "danger" | "warning"; cartLink?: boolean };

const EMPTY_ADDRESS: CheckoutAddress = { recipientName: "", recipientPhone: "", line1: "", line2: "", city: "", state: "", landmark: "", instructions: "" };
const DATES_SHOWN = 12;
const NEW_ADDRESS = "new";

function fromSaved(address: Address): CheckoutAddress {
  return {
    recipientName: address.recipientName,
    recipientPhone: address.recipientPhone,
    line1: address.line1,
    line2: address.line2,
    city: address.city,
    state: address.state,
    landmark: address.landmark,
    instructions: address.instructions,
  };
}

/** A v4 UUID. `crypto.randomUUID` needs a secure context, so fall back to random bytes elsewhere. */
function makeCheckoutKey(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function slotValue(start: number | undefined, end: number | undefined): string {
  return start === undefined || end === undefined || Number.isNaN(start) || Number.isNaN(end) ? "" : `${start}-${end}`;
}

function Step({ number, id, title, description, children }: { number: number; id: string; title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="min-w-0 scroll-mt-6 rounded-card bg-white p-4 shadow-card 2xs:p-5 sm:p-8">
      <div className="flex items-start gap-3">
        <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-deep text-sm font-semibold text-ivory">
          {number}
        </span>
        <div className="min-w-0 pt-0.5">
          <h2 id={`${id}-title`} className="text-h3">
            <span className="sr-only">Step {number}: </span>
            {title}
          </h2>
          {description ? <p className="mt-1 text-sm text-cocoa">{description}</p> : null}
        </div>
      </div>
      <div className="mt-5 min-w-0 sm:mt-6">{children}</div>
    </section>
  );
}

function Hint({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted">{children}</p>;
}

export function CheckoutForm({
  initialOptions,
  zones,
  pickups,
  addresses,
  defaults,
  signedInEmail,
  paymentsReady,
}: {
  initialOptions: CheckoutOptions;
  zones: ZoneChoice[];
  pickups: PickupChoice[];
  /** The signed-in customer's saved addresses; empty for guests. */
  addresses: Address[];
  defaults: { name: string; email: string; phone: string; method: Method; zoneId: string | null; addressId: string | null };
  /** Set when a customer is signed in. */
  signedInEmail: string | null;
  paymentsReady: boolean;
}) {
  const router = useRouter();
  const uid = useId();
  const [checkoutKey] = useState(makeCheckoutKey);
  const [options, setOptions] = useState(initialOptions);
  const [loadingOptions, startLoading] = useTransition();
  const [submitting, startSubmit] = useTransition();
  const [leaving, setLeaving] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showAllDates, setShowAllDates] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const requestId = useRef(0);

  // Coming back from the payment page with the browser's back button restores this page as it
  // was left: make the button usable again. The same checkout key returns the same order.
  useEffect(() => {
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) setLeaving(false);
    };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);

  const savedDefault = addresses.find((address) => address.id === defaults.addressId) ?? null;
  const [addressChoice, setAddressChoice] = useState<string>(savedDefault ? savedDefault.id : NEW_ADDRESS);
  /** What the customer typed as a new address, kept while they look at another choice. */
  const draftAddress = useRef<CheckoutAddress>(EMPTY_ADDRESS);

  const firstSlots = initialOptions.slots.filter((slot) => slot.available);
  const onlySlot = firstSlots.length === 1 ? firstSlots[0] : undefined;

  const form = useZodForm(checkoutInputSchema, {
    defaultValues: {
      checkoutKey,
      name: defaults.name,
      email: defaults.email,
      phone: defaults.phone,
      method: defaults.method,
      zoneId: defaults.zoneId,
      address: defaults.method === "DELIVERY" ? (savedDefault ? fromSaved(savedDefault) : EMPTY_ADDRESS) : null,
      saveAddress: false,
      pickupLocationId: pickups.length === 1 ? pickups[0]!.id : null,
      date: initialOptions.date ?? "",
      slotStart: onlySlot?.start,
      slotEnd: onlySlot?.end,
      notes: "",
      acceptTerms: false,
    } satisfies Partial<FormInput> as FormInput,
  });

  const method = useWatch({ control: form.control, name: "method" }) as Method;
  const zoneId = useWatch({ control: form.control, name: "zoneId" }) ?? null;
  const date = useWatch({ control: form.control, name: "date" });
  const slotStart = useWatch({ control: form.control, name: "slotStart" });
  const slotEnd = useWatch({ control: form.control, name: "slotEnd" });
  const pickupLocationId = useWatch({ control: form.control, name: "pickupLocationId" }) ?? null;
  const errors = form.formState.errors;
  const validateNow = form.formState.isSubmitted;

  const cart = options.cart;
  const lines = cart.lines.filter((line) => !line.issue);
  const deliveryBlocked = zones.length === 0 ? "Delivery is not available at the moment." : (() => {
    const line = lines.find((item) => !item.allowsDelivery);
    return line ? `${line.name} is for pickup only.` : null;
  })();
  const pickupBlocked = pickups.length === 0 ? "Pickup is not available at the moment." : (() => {
    const line = lines.find((item) => !item.allowsPickup);
    return line ? `${line.name} can only be delivered.` : null;
  })();
  const zone = zones.find((candidate) => candidate.id === zoneId) ?? null;

  // ── Server round trips ──────────────────────────────────────────────

  const clearSlot = () => {
    form.setValue("slotStart", undefined as unknown as number);
    form.setValue("slotEnd", undefined as unknown as number);
  };

  /** Asks the server for the fee, dates, time windows and totals of a fulfilment choice. */
  const reload = (query: ScheduleQuery, settle?: { keepDate: boolean }) => {
    const id = ++requestId.current;
    startLoading(async () => {
      let result = await loadCheckoutOptions(query);
      if (id !== requestId.current) return;
      // The chosen date may not suit a new method or area: move to the earliest one that does.
      if (result.ok && query.date && settle?.keepDate !== false) {
        const chosen = result.data.availability.dates.find((option) => option.date === query.date);
        const earliest = result.data.availability.earliestDate;
        if ((!chosen || !chosen.available) && earliest && earliest !== query.date) {
          result = await loadCheckoutOptions({ ...query, date: earliest });
          if (id !== requestId.current) return;
          if (result.ok) setNotice(`Your date has moved to ${result.data.availability.dates.find((option) => option.date === earliest)?.label ?? earliest}, the earliest available for this choice.`);
        }
      }
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      const next = result.data;
      setOptions(next);
      form.setValue("date", next.date ?? "", { shouldValidate: validateNow });
      const current = form.getValues();
      const kept = next.slots.find((slot) => slot.available && slot.start === current.slotStart && slot.end === current.slotEnd);
      const open = next.slots.filter((slot) => slot.available);
      if (!kept) {
        if (open.length === 1) {
          form.setValue("slotStart", open[0]!.start);
          form.setValue("slotEnd", open[0]!.end);
        } else {
          clearSlot();
        }
      }
    });
  };

  const chooseMethod = (next: Method) => {
    if (next === method) return;
    setNotice(null);
    setProblem(null);
    if (next === "PICKUP") {
      const current = form.getValues("address");
      if (current && addressChoice === NEW_ADDRESS) draftAddress.current = current as CheckoutAddress;
      form.setValue("address", null);
    } else {
      const saved = addresses.find((address) => address.id === addressChoice);
      form.setValue("address", saved ? fromSaved(saved) : draftAddress.current);
    }
    form.setValue("method", next, { shouldValidate: validateNow });
    reload({ method: next, zoneId: next === "DELIVERY" ? zoneId : null, date: date || null });
  };

  const chooseZone = (next: string | null) => {
    setNotice(null);
    reload({ method: "DELIVERY", zoneId: next, date: date || null });
  };

  const chooseSavedAddress = (choice: string) => {
    const current = form.getValues("address");
    if (addressChoice === NEW_ADDRESS && current) draftAddress.current = current as CheckoutAddress;
    setAddressChoice(choice);
    const saved = addresses.find((address) => address.id === choice);
    form.setValue("address", saved ? fromSaved(saved) : draftAddress.current, { shouldValidate: validateNow });
    if (saved) form.setValue("saveAddress", false);
    // A saved address remembers its delivery area.
    if (saved?.zoneId && saved.zoneId !== zoneId && zones.some((candidate) => candidate.id === saved.zoneId)) {
      form.setValue("zoneId", saved.zoneId, { shouldValidate: validateNow });
      chooseZone(saved.zoneId);
    }
  };

  const chooseDate = (next: string) => {
    setNotice(null);
    form.setValue("date", next, { shouldValidate: validateNow });
    reload({ method, zoneId: method === "DELIVERY" ? zoneId : null, date: next }, { keepDate: false });
  };

  const chooseSlot = (value: string) => {
    const [start, end] = value.split("-").map(Number);
    form.setValue("slotStart", start!, { shouldValidate: validateNow });
    form.setValue("slotEnd", end!, { shouldValidate: validateNow });
  };

  const scrollTo = (id: string) => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById(id)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };

  // ── Submitting ──────────────────────────────────────────────────────

  const onInvalid = (invalid: FieldErrors<FormInput>) => {
    const order: (keyof FormInput)[] = ["name", "email", "phone", "zoneId", "address", "pickupLocationId", "date", "slotStart", "slotEnd", "acceptTerms"];
    const first = order.find((key) => invalid[key]);
    if (first === "date" || first === "slotStart" || first === "slotEnd") scrollTo("checkout-schedule");
    else if (first === "pickupLocationId") scrollTo("checkout-fulfilment");
  };

  const onSubmit = form.handleSubmit((values) => {
    setProblem(null);
    startSubmit(async () => {
      const result = await submitOrder(values);
      if (result.ok) {
        setLeaving(true);
        const next = result.data.next;
        if (next.kind === "redirect") {
          window.location.assign(next.url);
        } else if (next.kind === "confirmed") {
          router.push(next.path);
        } else {
          toast.info(next.message);
          router.push(next.path);
        }
        return;
      }
      const query: ScheduleQuery = { method, zoneId: method === "DELIVERY" ? zoneId : null, date: date || null };
      switch (result.code) {
        case "slot_unavailable":
          setProblem({ tone: "warning", message: result.message });
          clearSlot();
          reload(query, { keepDate: false });
          scrollTo("checkout-schedule");
          break;
        case "out_of_stock":
        case "cart_invalid":
        case "cart_empty":
          setProblem({ tone: "danger", message: result.message, cartLink: true });
          break;
        case "coupon_invalid":
          setProblem({ tone: "warning", message: `${result.message} Remove the code in your cart, or try again.`, cartLink: true });
          reload(query);
          break;
        case "fulfilment_invalid":
          setProblem({ tone: "warning", message: result.message });
          reload(query);
          scrollTo("checkout-fulfilment");
          break;
        case "validation":
          applyActionErrors(form, result);
          break;
        default:
          setProblem({ tone: "danger", message: result.message });
      }
    });
  }, onInvalid);

  // ── What can be paid ────────────────────────────────────────────────

  const total = cart.totals.total;
  const feeKnown = cart.totals.deliveryFee !== null;
  const noDates = options.availability.earliestDate === null;
  const blocked: string | null =
    lines.length === 0 || cart.hasIssues
      ? "Your cart has changed. Please review it before paying."
      : !paymentsReady && total > 0
        ? "Online payment is not available at the moment."
        : options.quote.problems[0]?.message
          ? options.quote.problems[0].message
          : method === "DELIVERY" && !feeKnown
            ? "Choose your delivery area to see the total."
            : noDates
              ? "There are no dates available for this order."
              : null;
  const busy = submitting || leaving;
  const payLabel = total > 0 ? `Pay ${formatMoney(total)}` : "Place order";

  const dates = options.availability.dates;
  const selectedIndex = dates.findIndex((option) => option.date === date);
  const visibleDates = showAllDates || selectedIndex >= DATES_SHOWN ? dates : dates.slice(0, DATES_SHOWN);
  const currentSlot = slotValue(slotStart, slotEnd);
  const slotError = errors.slotStart || errors.slotEnd ? "Choose a time window." : undefined;
  const dateLabel = dates.find((option) => option.date === date)?.label;

  return (
    <form onSubmit={onSubmit} noValidate aria-busy={busy || undefined} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start lg:gap-10 xl:grid-cols-[minmax(0,1fr)_26rem]">
      <div className="flex min-w-0 flex-col gap-5 sm:gap-6">
        {!paymentsReady && total > 0 ? (
          <Alert tone="warning" role="status" title="Online payment is not available right now">
            We cannot take card or transfer payments on the site at the moment, so orders cannot be placed here.{" "}
            <Link href="/contact" className="font-medium underline underline-offset-4">
              Contact us
            </Link>{" "}
            and we will take your order directly.
          </Alert>
        ) : null}

        {/* 1. Contact */}
        <Step number={1} id="checkout-contact" title="Your details" description="We use these to confirm your order and reach you about it.">
          {signedInEmail ? (
            <p className="mb-4 text-sm text-cocoa">
              Signed in as <span className="font-medium break-anywhere text-espresso">{signedInEmail}</span>.
            </p>
          ) : (
            <p className="mb-4 text-sm text-cocoa">
              Checking out as a guest.{" "}
              <Link href="/login?next=%2Fcheckout" className="font-medium text-espresso underline underline-offset-4">
                Sign in
              </Link>{" "}
              to use saved addresses.
            </p>
          )}
          <FormGrid>
            <TextField form={form} name="name" label="Full name" required autoComplete="name" className="sm:col-span-2" />
            <TextField form={form} name="email" label="Email" type="email" required autoComplete="email" inputMode="email" spellCheck={false} />
            <TextField form={form} name="phone" label="Phone" type="tel" required autoComplete="tel" inputMode="tel" hint="For delivery updates. Example: 0803 123 4567" />
          </FormGrid>
        </Step>

        {/* 2. Fulfilment */}
        <Step number={2} id="checkout-fulfilment" title="Delivery or pickup">
          <RadioGroup value={method} onValueChange={(value) => chooseMethod(value as Method)} aria-label="How you will receive your order" className="xs:grid-cols-2">
            <ChoiceCard id={`${uid}-delivery`} value="DELIVERY" checked={method === "DELIVERY"} disabled={Boolean(deliveryBlocked)} reason={deliveryBlocked}>
              <span className="flex items-center gap-2 font-semibold text-espresso">
                <Truck className="size-[1.125rem] shrink-0" aria-hidden />
                Delivery
              </span>
              <span className="mt-0.5 block text-sm text-cocoa">Brought to your door in a time window</span>
            </ChoiceCard>
            <ChoiceCard id={`${uid}-pickup`} value="PICKUP" checked={method === "PICKUP"} disabled={Boolean(pickupBlocked)} reason={pickupBlocked}>
              <span className="flex items-center gap-2 font-semibold text-espresso">
                <Store className="size-[1.125rem] shrink-0" aria-hidden />
                Pickup
              </span>
              <span className="mt-0.5 block text-sm text-cocoa">Collect it yourself, free</span>
            </ChoiceCard>
          </RadioGroup>

          {method === "DELIVERY" ? (
            <div className="mt-6 grid min-w-0 gap-5">
              <SelectField
                form={form}
                name="zoneId"
                label="Delivery area"
                required
                placeholder="Choose your area"
                options={zones.map((candidate) => ({ value: candidate.id, label: `${candidate.name}: ${candidate.fee > 0 ? formatMoney(candidate.fee) : "free"}` }))}
                registerOptions={{ setValueAs: (value: string) => value || null, onChange: (event: { target: { value: string } }) => chooseZone(event.target.value || null) }}
              />
              {zone ? (
                <div className="-mt-2 space-y-1 rounded-control bg-ivory p-3.5 text-sm text-cocoa">
                  {zone.areas.length ? <p className="break-anywhere">Covers {zone.areas.join(", ")}.</p> : null}
                  <p>
                    Delivery fee {zone.fee > 0 ? <span className="price-figures text-espresso">{formatMoney(zone.fee)}</span> : "free"}
                    {zone.freeDeliveryAbove !== null ? <>, free on orders of {formatMoney(zone.freeDeliveryAbove)} or more</> : null}.
                  </p>
                  {zone.minOrder > 0 ? <p>Minimum order {formatMoney(zone.minOrder)}.</p> : null}
                </div>
              ) : null}

              {addresses.length ? (
                <fieldset className="min-w-0">
                  <legend className="mb-3 font-semibold text-espresso">Deliver to</legend>
                  <RadioGroup value={addressChoice} onValueChange={chooseSavedAddress} className="sm:grid-cols-2">
                    {addresses.map((address) => (
                      <ChoiceCard key={address.id} id={`${uid}-address-${address.id}`} value={address.id} checked={addressChoice === address.id}>
                        <span className="flex flex-wrap items-center gap-x-2 font-semibold text-espresso">
                          <MapPin className="size-4 shrink-0" aria-hidden />
                          <span className="break-anywhere">{address.label}</span>
                          {address.isDefault ? <span className="text-xs font-medium text-muted">Default</span> : null}
                        </span>
                        <span className="mt-1 block text-sm break-anywhere text-cocoa">
                          {address.recipientName}, {[address.line1, address.line2, address.city].filter(Boolean).join(", ")}
                        </span>
                      </ChoiceCard>
                    ))}
                    <ChoiceCard id={`${uid}-address-new`} value={NEW_ADDRESS} checked={addressChoice === NEW_ADDRESS}>
                      <span className="font-semibold text-espresso">A new address</span>
                    </ChoiceCard>
                  </RadioGroup>
                </fieldset>
              ) : null}

              {addressChoice === NEW_ADDRESS ? (
                <fieldset className="min-w-0">
                  <legend className="mb-3 font-semibold text-espresso">Delivery address</legend>
                  <FormGrid>
                    <TextField form={form} name="address.line1" label="Street address" required autoComplete="address-line1" className="sm:col-span-2" />
                    <TextField form={form} name="address.line2" label="Apartment, floor or estate" optional autoComplete="address-line2" className="sm:col-span-2" />
                    <TextField form={form} name="address.city" label="City or town" required autoComplete="address-level2" />
                    <TextField form={form} name="address.state" label="State" optional autoComplete="address-level1" />
                    <TextField form={form} name="address.landmark" label="Nearest landmark" optional className="sm:col-span-2" />
                    <TextField form={form} name="address.recipientName" label="Recipient's name" optional hint="If someone else will receive it." autoComplete="off" />
                    <TextField form={form} name="address.recipientPhone" label="Recipient's phone" optional type="tel" inputMode="tel" autoComplete="off" />
                    <TextareaField form={form} name="address.instructions" label="Delivery instructions" optional rows={2} placeholder="Gate code, which building, who to ask for" className="sm:col-span-2" />
                    {signedInEmail ? <CheckboxField form={form} name="saveAddress" label="Save this address to my account" className="sm:col-span-2" /> : null}
                  </FormGrid>
                </fieldset>
              ) : null}
            </div>
          ) : (
            <div className="mt-6 min-w-0">
              <fieldset className="min-w-0">
                <legend className="mb-3 font-semibold text-espresso">Where to collect</legend>
                <RadioGroup
                  value={pickupLocationId ?? ""}
                  onValueChange={(value) => form.setValue("pickupLocationId", value, { shouldValidate: validateNow })}
                  aria-invalid={errors.pickupLocationId ? true : undefined}
                  aria-describedby={errors.pickupLocationId ? `${uid}-pickup-error` : undefined}
                  className="sm:grid-cols-2"
                >
                  {pickups.map((location) => (
                    <ChoiceCard key={location.id} id={`${uid}-pickup-${location.id}`} value={location.id} checked={pickupLocationId === location.id}>
                      <span className="block font-semibold break-anywhere text-espresso">{location.name}</span>
                      <span className="mt-0.5 block text-sm break-anywhere text-cocoa">{location.address}</span>
                      {location.instructions ? <span className="mt-1 block text-sm break-anywhere text-muted">{location.instructions}</span> : null}
                    </ChoiceCard>
                  ))}
                </RadioGroup>
                {errors.pickupLocationId ? (
                  <p id={`${uid}-pickup-error`} role="alert" className="mt-2 text-sm font-medium text-danger">
                    {errors.pickupLocationId.message}
                  </p>
                ) : null}
              </fieldset>
            </div>
          )}

          {options.quote.problems.length ? (
            <Alert tone="warning" role="status" className="mt-5" title="This choice does not work for your order yet">
              <ul className="space-y-1">
                {options.quote.problems.map((item) => (
                  <li key={`${item.code}-${item.message}`}>{item.message}</li>
                ))}
              </ul>
            </Alert>
          ) : null}
        </Step>

        {/* 3. Schedule */}
        <Step number={3} id="checkout-schedule" title={method === "DELIVERY" ? "Delivery date and time" : "Pickup date and time"} description={options.availability.leadTimeHours > 0 ? `Your order needs about ${options.availability.leadTimeHours} hours to prepare, so the earliest dates are shown.` : undefined}>
          <div aria-busy={loadingOptions || undefined} className="relative min-w-0">
            {noDates ? (
              <Alert tone="warning" title="No dates available">
                We cannot fit this order into our schedule online right now.{" "}
                <Link href="/contact" className="font-medium underline underline-offset-4">
                  Contact us
                </Link>{" "}
                and we will try to help.
              </Alert>
            ) : (
              <>
                <fieldset className="min-w-0">
                  <legend className="mb-3 flex items-center gap-2 font-semibold text-espresso">
                    <CalendarDays className="size-4" aria-hidden />
                    Date
                  </legend>
                  <RadioGroup
                    value={date ?? ""}
                    onValueChange={chooseDate}
                    aria-invalid={errors.date ? true : undefined}
                    aria-describedby={errors.date ? `${uid}-date-error` : undefined}
                    className="grid-cols-1 gap-2 2xs:grid-cols-2 xs:grid-cols-3 sm:grid-cols-4"
                  >
                    {visibleDates.map((option) => (
                      <ChoiceCard key={option.date} id={`${uid}-date-${option.date}`} value={option.date} checked={date === option.date} disabled={!option.available} reason={option.available ? null : option.reason} className="p-3">
                        <span className="block text-[0.9375rem] font-semibold text-espresso">{option.label}</span>
                      </ChoiceCard>
                    ))}
                  </RadioGroup>
                  {dates.length > visibleDates.length ? (
                    <Button variant="ghost" size="sm" className="mt-2" onClick={() => setShowAllDates(true)}>
                      Show more dates
                    </Button>
                  ) : null}
                  {errors.date ? (
                    <p id={`${uid}-date-error`} role="alert" className="mt-2 text-sm font-medium text-danger">
                      {errors.date.message}
                    </p>
                  ) : null}
                </fieldset>

                <fieldset className="mt-6 min-w-0">
                  <legend className="mb-3 font-semibold text-espresso">{dateLabel ? `Time on ${dateLabel}` : "Time"}</legend>
                  {options.slots.length === 0 ? (
                    <Hint>Choose a date to see the times.</Hint>
                  ) : (
                    <RadioGroup
                      value={currentSlot}
                      onValueChange={chooseSlot}
                      aria-invalid={slotError ? true : undefined}
                      aria-describedby={slotError ? `${uid}-slot-error` : undefined}
                      className="sm:grid-cols-2"
                    >
                      {options.slots.map((slot) => (
                        <ChoiceCard key={slot.id} id={`${uid}-slot-${slot.start}-${slot.end}`} value={`${slot.start}-${slot.end}`} checked={currentSlot === `${slot.start}-${slot.end}`} disabled={!slot.available} reason={slot.available ? null : slot.reason}>
                          <span className="block font-semibold text-espresso">{slot.label}</span>
                          {slot.available && slot.remaining <= 3 ? (
                            <span className="mt-0.5 block text-sm font-medium text-warning">{slot.remaining === 1 ? "1 place left" : `${slot.remaining} places left`}</span>
                          ) : null}
                        </ChoiceCard>
                      ))}
                    </RadioGroup>
                  )}
                  {slotError ? (
                    <p id={`${uid}-slot-error`} role="alert" className="mt-2 text-sm font-medium text-danger">
                      {slotError}
                    </p>
                  ) : null}
                </fieldset>
              </>
            )}
            {notice ? (
              <p role="status" className="mt-4 text-sm text-info">
                {notice}
              </p>
            ) : null}
            {loadingOptions ? (
              <div className="absolute inset-0 grid place-items-center rounded-control bg-white/70">
                <Spinner label="Updating dates and times" className="size-6 text-cocoa" />
              </div>
            ) : null}
          </div>
        </Step>

        {/* 4. Notes */}
        <Step number={4} id="checkout-notes" title="Anything else?">
          <TextareaField form={form} name="notes" label="Notes for the bakery" optional rows={3} placeholder="Allergies, a surprise to keep quiet, anything we should know" />
        </Step>

        {/* 5. Review and pay */}
        <Step number={5} id="checkout-pay" title="Review and pay">
          <div className="rounded-control border border-line lg:hidden">
            <button
              type="button"
              aria-expanded={summaryOpen}
              aria-controls={`${uid}-summary`}
              onClick={() => setSummaryOpen((open) => !open)}
              className="flex min-h-12 w-full flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3.5 py-2.5 text-left"
            >
              <span className="inline-flex items-center gap-1.5 font-medium text-espresso">
                <ChevronDown className={cn("size-4 transition-transform duration-200", summaryOpen && "rotate-180")} aria-hidden />
                {summaryOpen ? "Hide" : "Show"} order summary
              </span>
              <span className="price-figures ml-auto text-lg text-espresso">{formatMoney(total)}</span>
            </button>
            <div id={`${uid}-summary`} hidden={!summaryOpen} className="border-t border-line p-3.5">
              <CheckoutSummary cart={cart} method={method} />
            </div>
          </div>

          <div className="mt-5 lg:mt-0">
            <CheckboxField
              form={form}
              name="acceptTerms"
              label={
                <>
                  I agree to the{" "}
                  <Link href="/terms" target="_blank" className="underline underline-offset-4">
                    terms of sale
                  </Link>{" "}
                  and{" "}
                  <Link href="/delivery" target="_blank" className="underline underline-offset-4">
                    delivery policy
                  </Link>
                  .
                </>
              }
            />
          </div>

          {problem ? (
            <Alert tone={problem.tone} role="alert" className="mt-4" action={problem.cartLink ? <Button asChild size="sm" variant="secondary"><Link href="/cart">Review your cart</Link></Button> : undefined}>
              {problem.message}
            </Alert>
          ) : null}
          <FormRootError form={form} className="mt-4" />

          <div className="mt-5">
            <ArrowButton type="submit" size="lg" fullWidth disabled={busy || loadingOptions || Boolean(blocked)} aria-busy={busy || undefined} aria-describedby={blocked ? `${uid}-blocked` : undefined}>
              {busy ? (total > 0 ? "Opening secure payment…" : "Placing your order…") : payLabel}
            </ArrowButton>
            {blocked ? (
              <p id={`${uid}-blocked`} className="mt-2.5 text-sm text-danger">
                {blocked}
              </p>
            ) : (
              <p className="mt-2.5 flex items-start gap-1.5 text-sm text-muted">
                <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                {total > 0 ? "You will pay on Paystack's secure page, then come straight back here." : "Nothing to pay: your order is confirmed straight away."}
              </p>
            )}
          </div>
        </Step>
      </div>

      <aside aria-labelledby={`${uid}-aside-title`} className="hidden min-w-0 lg:sticky lg:top-6 lg:block">
        <div className="rounded-card bg-white p-6 shadow-card xl:p-7">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id={`${uid}-aside-title`} className="text-h3">
              Order summary
            </h2>
            <Link href="/cart" className="text-sm font-medium text-espresso underline decoration-line-strong underline-offset-4 hover:decoration-espresso">
              Edit cart
            </Link>
          </div>
          <div className={cn("mt-5 transition-opacity", loadingOptions && "opacity-60")}>
            <CheckoutSummary cart={cart} method={method} />
          </div>
        </div>
      </aside>
    </form>
  );
}
