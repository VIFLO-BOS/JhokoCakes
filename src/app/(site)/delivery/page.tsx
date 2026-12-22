import type { Metadata } from "next";
import { CalendarDays, CalendarRange, CalendarX2, Clock, MapPin, Store, Truck, Zap } from "lucide-react";
import { compareDateKeys, dateKeyAt, formatDateKey, formatMinutes } from "@/lib/dates";
import { pageMetadata } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";
import { pluralise } from "@/lib/utils";
import { getContent } from "@/modules/content";
import { getContentPublishedAt } from "@/modules/content/pages-queries";
import { listClosures, listDeliveryZones, listPickupLocations, listTimeSlots, type Closure, type DeliveryZone } from "@/modules/scheduling";
import { getSettings } from "@/modules/settings";
import { CtaBand } from "@/components/content/cta-band";
import { PageIntro, pageCrumbs } from "@/components/content/page-intro";
import { EmptyNote, IconTile, SampleChip } from "@/components/content/parts";
import { LastUpdated, PolicyBody } from "@/components/content/policy";
import { windowRows } from "@/components/content/schedule";
import { ScheduleList } from "@/components/content/schedule-list";
import { Money } from "@/components/data/money";
import { ResponsiveTable, type TableColumn } from "@/components/data/responsive-table";
import { MotionRoot, Reveal, RevealGroup, RevealItem } from "@/components/motion/reveal";
import { PillLink } from "@/components/noir/pill-button";
import { SectionHeader } from "@/components/noir/section-header";
import { GlowCard } from "@/components/noir/surface";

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
        <span className="font-medium text-fg">{zone.name}</span>
        {/* Seeded placeholders are labelled until staff replace them. */}
        {zone.isSample ? <SampleChip /> : null}
      </span>
    ),
  },
  { key: "areas", header: "Areas covered", cell: (zone) => (zone.areas.length ? zone.areas.join(", ") : <span className="text-fg-60">Ask us</span>), className: "min-w-48" },
  { key: "fee", header: "Delivery fee", align: "right", cell: (zone) => (zone.fee === 0 ? "Free" : <Money amount={zone.fee} className="text-fg" />) },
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
        <span className="text-fg-60">Not offered</span>
      ),
  },
  { key: "sameDay", header: "Same day", cell: (zone) => (zone.sameDayAllowed ? "Available" : "Not available"), className: "whitespace-nowrap" },
  { key: "notice", header: "Extra notice", align: "right", cell: (zone) => (zone.extraLeadTimeHours > 0 ? pluralise(zone.extraLeadTimeHours, "hour") : "None") },
];

/** The space above each block of the page: tighter than a home section, because these are parts of one reference page. */
const BLOCK = "container-site pt-20 min-[50.625rem]:pt-28";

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
    <MotionRoot>
      <PageIntro
        crumbs={pageCrumbs(title, "/delivery")}
        tag="Delivery and pickup"
        title={title}
        intro="Choose delivery or pickup at checkout, then a date and a time window. The zones, fees and times on this page are our current schedule."
      >
        <LastUpdated at={publishedAt} className="mt-6" />
      </PageIntro>

      <section aria-labelledby="delivery-rules" className="container-site pt-14 min-[50.625rem]:pt-20">
        <h2 id="delivery-rules" className="sr-only">
          Timing rules
        </h2>
        <RevealGroup as="ul" delay={0.5} stagger={0.1} className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {facts.map((fact) => (
            <RevealItem as="li" key={fact.title} className="flex min-w-0">
              <GlowCard glow="foot" className="flex w-full min-w-0 flex-col px-6 py-8">
                <IconTile>
                  <fact.icon />
                </IconTile>
                <div aria-hidden="true" className="rule-fade-start mt-7 w-[86.7%]" />
                <h3 className="text-item-title mt-8 text-fg">{fact.title}</h3>
                <p className="mt-5 text-fg-80">{fact.body}</p>
              </GlowCard>
            </RevealItem>
          ))}
        </RevealGroup>
      </section>

      {policy.body ? (
        <section aria-label="How delivery and pickup work" className={BLOCK}>
          <Reveal y={30}>
            <PolicyBody source={policy.body} tone="noir" />
          </Reveal>
        </section>
      ) : null}

      <section aria-labelledby="delivery-zones" className={BLOCK}>
        <SectionHeader id="delivery-zones" align="left" size="panel" tag="Delivery" title="Where we deliver" lead="Fees are confirmed at checkout before you pay." />
        <Reveal y={30} className="mt-10 min-[50.625rem]:mt-12">
          <ResponsiveTable
            rows={zones}
            columns={ZONE_COLUMNS}
            rowKey={(zone) => zone.id}
            caption="Delivery zones with their fees, minimum orders and same-day availability"
            empty={
              <EmptyNote
                icon={<Truck />}
                title="Delivery areas are not set up yet"
                description={hasPickup ? "Pickup is available in the meantime, or contact us to arrange a delivery." : "Contact us to arrange your order."}
                action={
                  <PillLink href="/contact" variant="outline">
                    Contact us
                  </PillLink>
                }
              />
            }
          />
        </Reveal>
      </section>

      <section aria-labelledby="delivery-times" className={BLOCK}>
        <SectionHeader id="delivery-times" align="left" size="panel" tag="Times" title="Delivery and pickup times" />
        <RevealGroup delay={0.3} stagger={0.1} className="mt-10 grid gap-2 min-[50.625rem]:mt-12 min-[50.625rem]:grid-cols-2">
          {hasDelivery ? (
            <RevealItem className="flex min-w-0">
              <GlowCard glow="foot" className="flex w-full min-w-0 flex-col gap-6 px-5 py-7 2xs:px-6 2xs:py-8 min-[50.625rem]:p-8">
                <div className="flex items-center gap-3">
                  <Truck aria-hidden="true" strokeWidth={1.5} className="size-6 shrink-0 text-gold-bright" />
                  <h3 className="text-item-title text-fg">Delivery times</h3>
                </div>
                <ScheduleList rows={delivery.rows} closedLabel="No deliveries" />
                <p className="mt-auto text-fg-60">
                  {delivery.fromOpeningHours ? "Deliveries run during our opening hours. " : "Choose one of these windows at checkout. "}
                  Windows fill up, so the earliest ones may not all be open on the day you want.
                </p>
              </GlowCard>
            </RevealItem>
          ) : null}
          {hasPickup ? (
            <RevealItem className="flex min-w-0">
              <GlowCard glow="foot" className="flex w-full min-w-0 flex-col gap-6 px-5 py-7 2xs:px-6 2xs:py-8 min-[50.625rem]:p-8">
                <div className="flex items-center gap-3">
                  <Store aria-hidden="true" strokeWidth={1.5} className="size-6 shrink-0 text-gold-bright" />
                  <h3 className="text-item-title text-fg">Pickup times</h3>
                </div>
                <ScheduleList rows={pickup.rows} closedLabel="No pickups" />
                <p className="mt-auto text-fg-60">{pickup.fromOpeningHours ? "Collect any time during our opening hours. " : "Choose one of these windows at checkout. "}Pickup is free.</p>
              </GlowCard>
            </RevealItem>
          ) : null}
          {!hasDelivery && !hasPickup ? (
            <RevealItem className="min-[50.625rem]:col-span-2">
              <EmptyNote icon={<Clock />} title="Times are not published yet" description="Contact us and we will arrange a time with you." />
            </RevealItem>
          ) : null}
        </RevealGroup>
      </section>

      <section aria-labelledby="delivery-pickup" className={BLOCK}>
        <SectionHeader id="delivery-pickup" align="left" size="panel" tag="Pickup" title="Where to collect" />
        {hasPickup ? (
          <RevealGroup as="ul" delay={0.3} stagger={0.1} className="mt-10 grid gap-2 min-[50.625rem]:mt-12 min-[50.625rem]:grid-cols-2">
            {pickups.map((location) => (
              <RevealItem as="li" key={location.id} className="flex min-w-0">
                <GlowCard className="flex w-full min-w-0 flex-col gap-4 px-5 py-7 2xs:px-6 2xs:py-8 min-[50.625rem]:p-8">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="text-item-title break-anywhere text-fg">{location.name}</h3>
                    {location.isSample ? <SampleChip /> : null}
                  </div>
                  <p className="flex items-start gap-2.5 text-fg">
                    <MapPin aria-hidden="true" strokeWidth={1.5} className="mt-0.5 size-5 shrink-0 text-gold-bright" />
                    <span className="min-w-0 break-anywhere">{location.address}</span>
                  </p>
                  {location.instructions ? <p className="text-fg-80">{location.instructions}</p> : null}
                </GlowCard>
              </RevealItem>
            ))}
          </RevealGroup>
        ) : (
          <EmptyNote className="mt-10" icon={<Store />} title="Pickup is not available at the moment" description={hasDelivery ? "Every order is delivered for now." : "Contact us to arrange your order."} />
        )}
      </section>

      <section aria-labelledby="delivery-closures" className={BLOCK}>
        <SectionHeader id="delivery-closures" align="left" size="panel" tag="Closures" title="Days we are closed" />
        {upcoming.length > 0 ? (
          <RevealGroup as="ul" delay={0.3} stagger={0.08} className="mt-10 grid gap-2 sm:grid-cols-2 min-[50.625rem]:mt-12 lg:grid-cols-3">
            {upcoming.map((closure) => (
              <RevealItem as="li" key={closure.id} className="flex min-w-0">
                <GlowCard className="flex w-full min-w-0 items-start gap-3.5 p-5">
                  <CalendarX2 aria-hidden="true" strokeWidth={1.5} className="mt-0.5 size-5 shrink-0 text-gold-bright" />
                  <div className="min-w-0">
                    <p className="font-medium text-fg">
                      <time dateTime={closure.date}>{formatDateKey(closure.date)}</time>
                    </p>
                    <p className="mt-1 text-fg-80">{CLOSURE_SCOPE[closure.appliesTo]}</p>
                    {closure.reason ? <p className="mt-1 break-anywhere text-fg-60">{closure.reason}</p> : null}
                  </div>
                </GlowCard>
              </RevealItem>
            ))}
          </RevealGroup>
        ) : (
          <Reveal y={30}>
            <p className="mt-8 max-w-[36.5rem] text-fg-80">No closures are planned. Dates we cannot fulfil are never offered at checkout.</p>
          </Reveal>
        )}
      </section>

      <CtaBand
        id="delivery-more"
        heading="Pick a date that suits you"
        body="Add what you would like to your cart and checkout will show the dates and times available for it."
        primary={{ href: "/shop", label: "Shop the menu" }}
        secondary={[{ href: "/faq", label: "Read the questions" }]}
      />
    </MotionRoot>
  );
}
