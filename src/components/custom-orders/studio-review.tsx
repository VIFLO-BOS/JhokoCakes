"use client";

import { formatPhone, normalisePhone } from "@/lib/phone";
import { CAKE_TYPE_LABELS, EVENT_TYPE_LABELS } from "@/modules/custom-orders/types";
import { DefinitionList, type DefinitionItem } from "@/components/data/definition-list";
import { FULFILMENT_LABELS, PREFERRED_CONTACT_LABELS, describeSize, formatBudget, formatEventDate } from "@/components/custom-orders/format";
import { STUDIO_STEPS, asksForTiers, type StudioValues } from "@/components/custom-orders/studio-steps";
import { Button } from "@/components/ui/button";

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
    <div className="flex min-w-0 flex-col gap-4">
      {sections.map((items, index) => {
        const step = STUDIO_STEPS[index]!;
        return (
          <section key={step.key} aria-labelledby={`review-${step.key}`} className="min-w-0 rounded-panel border border-line p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
              <h3 id={`review-${step.key}`} className="font-semibold text-espresso">
                {step.title}
              </h3>
              <Button variant="link" size="sm" onClick={() => onChange(index)} className="min-h-11">
                Change<span className="sr-only"> {step.title.toLowerCase()}</span>
              </Button>
            </div>
            <DefinitionList items={items} />
          </section>
        );
      })}
    </div>
  );
}
