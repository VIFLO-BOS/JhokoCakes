import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, CalendarRange, CalendarX2, Clock, MapPin, Store, Truck, Zap } from "lucide-react";
import { compareDateKeys, dateKeyAt, formatDateKey, formatMinutes } from "@/lib/dates";
import { pageMetadata } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";
import { pluralise } from "@/lib/utils";
import { getContent } from "@/modules/content";
import { getContentPublishedAt } from "@/modules/content/pages-queries";
import { listClosures, listDeliveryZones, listPickupLocations, listTimeSlots, type Closure, type DeliveryZone } from "@/modules/scheduling";
import { getSettings } from "@/modules/settings";
import { SectionHeading } from "@/components/brand/section-heading";
import { CtaBand } from "@/components/content/cta-band";
import { PageIntro, pageCrumbs } from "@/components/content/page-intro";
import { LastUpdated, PolicyBody } from "@/components/content/policy";
import { windowRows } from "@/components/content/schedule";
import { ScheduleList } from "@/components/content/schedule-list";
import { EmptyState } from "@/components/data/empty-state";
import { Money } from "@/components/data/money";
import { ResponsiveTable, type TableColumn } from "@/components/data/responsive-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

/** Served from cache; refreshed when staff change delivery settings or the policy, and at least hourly. */
export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const policy = await getContent("policy:delivery");
  return pageMetadata({
    title: policy.title || "Delivery and pickup",
    description: `Where ${SITE_NAME} delivers, what it costs, delivery and pickup times, how much notice we need, and upcoming closures.`,
    path: "/delivery",
  });
}

const CLOSURE_SCOPE: Record<Closure["appliesTo"], string> = {
  ALL: "No deliveries or pickups",
  DELIVERY: "No deliveries; pickup as usual",
  PICKUP: "No pickups; deliveries as usual",
};

const ZONE_COLUMNS: TableColumn<DeliveryZone>[] = [
  {
    key: "zone",
    header: "Zone",
    primary: true,
    cell: (zone) => (
      <span className="inline-flex flex-wrap items-center gap-2">
        <span className="font-semibold text-espresso">{zone.name}</span>
        {/* Seeded placeholders are labelled until staff replace them. */}
        {zone.isSample ? (
          <Badge tone="neutral" size="sm">
            Sample
          </Badge>
        ) : null}
      </span>
    ),
  },
  { key: "areas", header: "Areas covered", cell: (zone) => (zone.areas.length ? zone.areas.join(", ") : <span className="text-muted">Ask us</span>), className: "min-w-48" },
  { key: "fee", header: "Delivery fee", align: "right", cell: (zone) => (zone.fee === 0 ? "Free" : <Money amount={zone.fee} />) },
  { key: "min", header: "Minimum order", align: "right", cell: (zone) => (zone.minOrder > 0 ? <Money amount={zone.minOrder} /> : "None") },
  {
    key: "free",
    header: "Free delivery",
    align: "right",
    cell: (zone) =>
      zone.freeDeliveryAbove !== null ? (
        <span>
          From <Money amount={zone.freeDeliveryAbove} />
        </span>
      ) : (
        <span className="text-muted">Not offered</span>
      ),
  },
  { key: "sameDay", header: "Same day", cell: (zone) => (zone.sameDayAllowed ? "Available" : "Not available"), className: "whitespace-nowrap" },
  { key: "notice", header: "Extra notice", align: "right", cell: (zone) => (zone.extraLeadTimeHours > 0 ? pluralise(zone.extraLeadTimeHours, "hour") : "None") },
];

export default async function DeliveryPage() {
  const [policy, publishedAt, zones, slots, pickups, closures, prep, hours] = await Promise.all([
    getContent("policy:delivery"),
    getContentPublishedAt("policy:delivery"),
    listDeliveryZones({ activeOnly: true }),
    listTimeSlots(),
    listPickupLocations({ activeOnly: true }),
    listClosures(),
    getSettings("orderPreparation"),
    getSettings("hours"),
  ]);

  const title = policy.title || "Delivery and pickup";
  const today = dateKeyAt(new Date());
  const upcoming = closures.filter((closure) => compareDateKeys(closure.date, today) >= 0);
  const delivery = windowRows(slots, "DELIVERY", hours);
  const pickup = windowRows(slots, "PICKUP", hours);
  const hasDelivery = zones.length > 0;
  const hasPickup = pickups.length > 0;

  const facts = [
    {
      icon: Clock,
      title: "Daily cut-off",
      body:
        prep.dailyCutoffMinutes >= 1440
          ? "Orders count from the moment you place them, at any time of day."
          : `Orders placed after ${formatMinutes(prep.dailyCutoffMinutes)} count as placed the next day.`,
    },
    {
      icon: Zap,
      title: "Same-day orders",
      body: prep.sameDayEnabled
        ? `Order by ${formatMinutes(prep.sameDayCutoffMinutes)} for same-day delivery or pickup. Only items marked as same-day qualify${zones.some((zone) => !zone.sameDayAllowed) ? ", and not every delivery zone offers it" : ""}.`
        : "We are not taking same-day orders at the moment. The earliest date is tomorrow.",
    },
    {
      icon: CalendarDays,
      title: "Notice we need",
      body: `Each product page shows how much notice that item needs, and checkout only offers dates we can meet.${prep.customOrderMinNoticeDays > 0 ? ` Custom cakes need at least ${prep.customOrderMinNoticeDays} ${prep.customOrderMinNoticeDays === 1 ? "day's" : "days'"} notice.` : ""}`,
    },
    {
      icon: CalendarRange,
      title: "Planning ahead",
      body: `You can schedule an order up to ${pluralise(prep.maxDaysAhead, "day")} ahead. An unpaid order holds its time for ${pluralise(prep.orderExpiryMinutes, "minute")}.`,
    },
  ];

  return (
    <>
      <PageIntro
        crumbs={pageCrumbs(title, "/delivery")}
        eyebrow="Delivery and pickup"
        title={title}
        intro="Choose delivery or pickup at checkout, then a date and a time window. The zones, fees and times on this page are our current schedule."
      >
        <LastUpdated at={publishedAt} className="mt-4" />
      </PageIntro>

      <div className="container-page flex flex-col gap-14 pt-8 pb-14 sm:gap-20 sm:pt-12 sm:pb-20">
        <section aria-labelledby="delivery-rules">
          <h2 id="delivery-rules" className="sr-only">
            Timing rules
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {facts.map((fact) => (
              <li key={fact.title} className="flex min-w-0 flex-col gap-3 rounded-card bg-white p-5 shadow-card 2xs:p-6">
                <span aria-hidden className="grid size-10 place-items-center rounded-full bg-blush text-espresso">
                  <fact.icon className="size-[1.125rem]" />
                </span>
                <h3 className="text-title text-espresso">{fact.title}</h3>
                <p className="text-cocoa">{fact.body}</p>
              </li>
            ))}
          </ul>
        </section>

        {policy.body ? (
          <section aria-label="How delivery and pickup work">
            <PolicyBody source={policy.body} />
          </section>
        ) : null}

        <section aria-labelledby="delivery-zones">
          <SectionHeading id="delivery-zones" eyebrow="Delivery" heading="Where we deliver" body="Fees are confirmed at checkout before you pay." align="left" />
          <div className="mt-8">
            <ResponsiveTable
              rows={zones}
              columns={ZONE_COLUMNS}
              rowKey={(zone) => zone.id}
              caption="Delivery zones with their fees, minimum orders and same-day availability"
              empty={
                <EmptyState
                  icon={<Truck />}
                  title="Delivery areas are not set up yet"
                  description={hasPickup ? "Pickup is available in the meantime, or contact us to arrange a delivery." : "Contact us to arrange your order."}
                  action={
                    <Button asChild variant="secondary">
                      <Link href="/contact">Contact us</Link>
                    </Button>
                  }
                />
              }
            />
          </div>
        </section>

        <section aria-labelledby="delivery-times" className="grid gap-6 lg:grid-cols-2">
          <h2 id="delivery-times" className="sr-only">
            Delivery and pickup times
          </h2>
          {hasDelivery ? (
            <div className="flex min-w-0 flex-col gap-5 rounded-card bg-ivory-deep p-5 2xs:p-6 sm:p-8">
              <div className="flex items-center gap-3">
                <Truck aria-hidden className="size-5 shrink-0 text-champagne-ink" />
                <h3 className="text-h3 text-espresso">Delivery times</h3>
              </div>
              <ScheduleList rows={delivery.rows} closedLabel="No deliveries" />
              <p className="text-sm text-muted">
                {delivery.fromOpeningHours ? "Deliveries run during our opening hours. " : "Choose one of these windows at checkout. "}
                Windows fill up, so the earliest ones may not all be open on the day you want.
              </p>
            </div>
          ) : null}
          {hasPickup ? (
            <div className="flex min-w-0 flex-col gap-5 rounded-card bg-ivory-deep p-5 2xs:p-6 sm:p-8">
              <div className="flex items-center gap-3">
                <Store aria-hidden className="size-5 shrink-0 text-champagne-ink" />
                <h3 className="text-h3 text-espresso">Pickup times</h3>
              </div>
              <ScheduleList rows={pickup.rows} closedLabel="No pickups" />
              <p className="text-sm text-muted">{pickup.fromOpeningHours ? "Collect any time during our opening hours. " : "Choose one of these windows at checkout. "}Pickup is free.</p>
            </div>
          ) : null}
          {!hasDelivery && !hasPickup ? (
            <EmptyState className="lg:col-span-2" icon={<Clock />} title="Times are not published yet" description="Contact us and we will arrange a time with you." />
          ) : null}
        </section>

        <section aria-labelledby="delivery-pickup">
          <SectionHeading id="delivery-pickup" eyebrow="Pickup" heading="Where to collect" align="left" />
          {hasPickup ? (
            <ul className="mt-8 grid gap-4 md:grid-cols-2">
              {pickups.map((location) => (
                <li key={location.id} className="flex min-w-0 flex-col gap-3 rounded-card bg-white p-5 shadow-card 2xs:p-6 sm:p-8">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-title break-anywhere text-espresso">{location.name}</h3>
                    {location.isSample ? (
                      <Badge tone="neutral" size="sm">
                        Sample
                      </Badge>
                    ) : null}
                  </div>
                  <p className="flex items-start gap-2.5 text-espresso">
                    <MapPin aria-hidden className="mt-1 size-4 shrink-0 text-champagne-ink" />
                    <span className="min-w-0 break-anywhere">{location.address}</span>
                  </p>
                  {location.instructions ? <p className="text-cocoa">{location.instructions}</p> : null}
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState className="mt-8" icon={<Store />} title="Pickup is not available at the moment" description={hasDelivery ? "Every order is delivered for now." : "Contact us to arrange your order."} />
          )}
        </section>

        <section aria-labelledby="delivery-closures">
          <SectionHeading id="delivery-closures" eyebrow="Closures" heading="Days we are closed" align="left" />
          {upcoming.length > 0 ? (
            <ul className="mt-8 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {upcoming.map((closure) => (
                <li key={closure.id} className="flex min-w-0 items-start gap-3 rounded-panel border border-line bg-white p-4">
                  <CalendarX2 aria-hidden className="mt-0.5 size-5 shrink-0 text-danger" />
                  <div className="min-w-0">
                    <p className="font-semibold text-espresso">
                      <time dateTime={closure.date}>{formatDateKey(closure.date)}</time>
                    </p>
                    <p className="text-sm text-cocoa">{CLOSURE_SCOPE[closure.appliesTo]}</p>
                    {closure.reason ? <p className="mt-1 text-sm break-anywhere text-muted">{closure.reason}</p> : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-6 text-cocoa">No closures are planned. Dates we cannot fulfil are never offered at checkout.</p>
          )}
        </section>
      </div>

      <CtaBand
        id="delivery-more"
        afterSection
        eyebrow="Ready to order?"
        heading="Pick a date that suits you"
        body="Add what you would like to your cart and checkout will show the dates and times available for it."
        primary={{ href: "/shop", label: "Shop the menu" }}
        secondary={[{ href: "/faq", label: "Read the FAQ" }]}
      />
    </>
  );
}
