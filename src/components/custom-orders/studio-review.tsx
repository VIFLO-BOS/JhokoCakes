"use client";

import { formatPhone, normalisePhone } from "@/lib/phone";
import { CAKE_TYPE_LABELS, EVENT_TYPE_LABELS } from "@/modules/custom-orders/types";
import { DefinitionList, type DefinitionItem } from "@/components/data/definition-list";
import { FULFILMENT_LABELS, PREFERRED_CONTACT_LABELS, describeSize, formatBudget, formatEventDate } from "@/components/custom-orders/format";
import { STUDIO_STEPS, asksForTiers, type StudioValues } from "@/components/custom-orders/studio-steps";

/** The last step of the studio: everything entered, step by step, each with a way back to change it. */
export function StudioReview({ values, onChange }: { values: StudioValues; onChange: (step: number) => void }) {
  const phone = normalisePhone(values.phone);
  const sections: DefinitionItem[][] = [
    [
      { label: "Occasion", value: values.eventType ? EVENT_TYPE_LABELS[values.eventType] : "Not chosen" },
      { label: "Date", value: values.eventDate ? formatEventDate(values.eventDate, values.eventTime) : "Not chosen" },
    ],
    [
      { label: "Cake", value: values.cakeType ? CAKE_TYPE_LABELS[values.cakeType] : "Not chosen" },
      { label: "Size", value: describeSize(values.servings, asksForTiers(values.cakeType) ? values.tiers : null) ?? "Left to the bakery" },
      { label: "Flavours", value: values.flavours.length ? values.flavours.join(", ") : "Not chosen yet" },
    ],
    [
      { label: "Design", value: <span className="whitespace-pre-line">{values.designDescription.trim()}</span> },
      { label: "Colours", value: values.colours.length ? values.colours.join(", ") : "Not given" },
      { label: "Wording", value: values.customText.trim() ? `“${values.customText.trim()}”` : "None" },
      { label: "Photos", value: values.images.length ? `${values.images.length} attached` : "None" },
    ],
    [
      { label: "Budget", value: formatBudget(values.budgetMin, values.budgetMax) ?? "Not given" },
      { label: "Delivery or pickup", value: values.fulfilmentMethod === "DELIVERY" && values.deliveryArea.trim() ? `${FULFILMENT_LABELS.DELIVERY} to ${values.deliveryArea.trim()}` : FULFILMENT_LABELS[values.fulfilmentMethod] },
      ...(values.specialInstructions.trim() ? [{ label: "Anything else", value: <span className="whitespace-pre-line">{values.specialInstructions.trim()}</span> }] : []),
    ],
    [
      { label: "Name", value: values.name.trim() },
      { label: "Email", value: values.email.trim() },
      { label: "Phone", value: phone ? formatPhone(phone) : values.phone.trim() },
      { label: "Contact me by", value: PREFERRED_CONTACT_LABELS[values.preferredContact] },
    ],
  ];

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {sections.map((items, index) => {
        const step = STUDIO_STEPS[index]!;
        return (
          <section key={step.key} aria-labelledby={`review-${step.key}`} className="min-w-0 rounded-xl border border-hair-10 bg-noir-sunken p-4 2xs:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
              <h3 id={`review-${step.key}`} className="font-display text-lg font-medium text-fg">
                {step.title}
              </h3>
              <button
                type="button"
                onClick={() => onChange(index)}
                className="inline-flex min-h-11 items-center rounded-[4px] font-medium text-fg-80 underline decoration-hair-35 underline-offset-4 transition-colors duration-200 hover:text-gold-bright hover:decoration-gold-bright"
              >
                Change<span className="sr-only"> {step.title.toLowerCase()}</span>
              </button>
            </div>
            <DefinitionList items={items} />
          </section>
        );
      })}
    </div>
  );
}
