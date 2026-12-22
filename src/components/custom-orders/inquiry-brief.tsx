import { cn } from "@/lib/utils";
import { DefinitionList, type DefinitionItem } from "@/components/data/definition-list";
import { Paragraphs } from "@/components/data/markdown";
import { CAKE_TYPE_LABELS, EVENT_TYPE_LABELS, type Inquiry } from "@/modules/custom-orders/types";
import { FULFILMENT_LABELS, describeSize, formatBudget, formatEventDate } from "@/components/custom-orders/format";

type BriefFields = Pick<
  Inquiry,
  | "eventType"
  | "eventDate"
  | "eventTime"
  | "cakeType"
  | "servings"
  | "tiers"
  | "flavours"
  | "colours"
  | "customText"
  | "designDescription"
  | "budgetMin"
  | "budgetMax"
  | "fulfilmentMethod"
  | "deliveryArea"
  | "specialInstructions"
>;

/**
 * What the customer asked for, as a labelled list followed by their design description. Used on both customer and staff pages:
 * `tone="noir"` uses the dark storefront's colours, without it the older names that also read on the light dashboard.
 */
export function InquiryBrief({ inquiry, tone }: { inquiry: BriefFields; tone?: "noir" }) {
  const noir = tone === "noir";
  const heading = noir ? "font-medium text-fg" : "text-sm font-semibold text-espresso";
  const body = noir ? "mt-2 gap-3 leading-[1.6] text-fg-80" : "mt-2 gap-3 text-[0.9375rem] text-cocoa";
  const items: DefinitionItem[] = [
    { label: "Occasion", value: EVENT_TYPE_LABELS[inquiry.eventType] },
    { label: "Event date", value: formatEventDate(inquiry.eventDate, inquiry.eventTime) },
    { label: "Cake", value: CAKE_TYPE_LABELS[inquiry.cakeType] },
    { label: "Size", value: describeSize(inquiry.servings, inquiry.tiers) ?? "Left to the bakery" },
    { label: "Flavours", value: inquiry.flavours.length ? inquiry.flavours.join(", ") : "Not chosen yet" },
    { label: "Colours", value: inquiry.colours.length ? inquiry.colours.join(", ") : "Not given" },
    { label: "Wording on the cake", value: inquiry.customText ? `“${inquiry.customText}”` : "None" },
    { label: "Budget", value: formatBudget(inquiry.budgetMin, inquiry.budgetMax) ?? "Not given" },
    { label: "Delivery or pickup", value: inquiry.fulfilmentMethod === "DELIVERY" && inquiry.deliveryArea ? `${FULFILMENT_LABELS.DELIVERY} to ${inquiry.deliveryArea}` : FULFILMENT_LABELS[inquiry.fulfilmentMethod] },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <DefinitionList items={items} />
      <div className="min-w-0">
        <h3 className={heading}>Design</h3>
        <Paragraphs text={inquiry.designDescription} className={cn(body, "break-anywhere")} />
      </div>
      {inquiry.specialInstructions ? (
        <div className="min-w-0">
          <h3 className={heading}>Anything else</h3>
          <Paragraphs text={inquiry.specialInstructions} className={cn(body, "break-anywhere")} />
        </div>
      ) : null}
    </div>
  );
}
