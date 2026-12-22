import type { Metadata } from "next";
import { dateKeyAt } from "@/lib/dates";
import { can } from "@/server/auth/permissions";
import { requireStaff } from "@/server/auth/session";
import { hrefWith, readEnum, type SearchParams } from "@/modules/analytics";
import { listClosures, listDeliveryZones, listPickupLocations, listTimeSlots } from "@/modules/scheduling";
import { countOrdersOnDates } from "@/modules/scheduling/staff-queries";
import { getSettingsForEdit, getSetupStatus, type SettingsChange } from "@/modules/settings/staff-status";
import type { SettingsKey } from "@/modules/settings/types";
import { PageHeader } from "@/components/data/page-header";
import { Alert } from "@/components/ui/alert";
import { LinkTabs } from "@/components/admin/catalog/shared";
import { ActiveTabScroller } from "@/components/admin/settings/active-tab-scroller";
import { BusinessForm } from "@/components/admin/settings/business-form";
import { Closures } from "@/components/admin/settings/closures";
import { DeliveryZones } from "@/components/admin/settings/delivery-zones";
import { HoursForm } from "@/components/admin/settings/hours-form";
import { NotificationsForm } from "@/components/admin/settings/notifications-form";
import { PaymentProviderStatus, PaymentsForm } from "@/components/admin/settings/payments-form";
import { PickupLocations } from "@/components/admin/settings/pickup-locations";
import { PreparationForm } from "@/components/admin/settings/preparation-form";
import type { SettingsChangeView } from "@/components/admin/settings/settings-form";
import { TaxForm } from "@/components/admin/settings/tax-form";
import { TimeSlots } from "@/components/admin/settings/time-slots";

const TABS = [
  { key: "business", label: "Business" },
  { key: "hours", label: "Opening hours" },
  { key: "preparation", label: "Order preparation" },
  { key: "tax", label: "Tax" },
  { key: "payments", label: "Payments" },
  { key: "notifications", label: "Notifications" },
  { key: "zones", label: "Delivery zones" },
  { key: "slots", label: "Time slots" },
  { key: "closures", label: "Closures" },
  { key: "pickup", label: "Pickup locations" },
] as const;
type Tab = (typeof TABS)[number]["key"];
const TAB_KEYS = TABS.map((tab) => tab.key);
const DELIVERY_TABS: readonly Tab[] = ["zones", "slots", "closures", "pickup"];
const TAB_GROUPS = [
  { key: "shop", label: "Shop", nav: "Shop settings", tabs: TAB_KEYS.filter((key) => !DELIVERY_TABS.includes(key)) },
  { key: "delivery", label: "Delivery", nav: "Delivery set-up", tabs: DELIVERY_TABS },
] as const;
const METHODS = ["delivery", "pickup"] as const;

const PATH = "/admin/settings";

export async function generateMetadata({ searchParams }: { searchParams: Promise<SearchParams> }): Promise<Metadata> {
  const tab = readEnum(await searchParams, "tab", TAB_KEYS) ?? "business";
  const label = TABS.find((entry) => entry.key === tab)?.label ?? "Business";
  return { title: `${label} | Settings` };
}

function changeView(change: SettingsChange): SettingsChangeView {
  return change ? { at: change.at.toISOString(), byName: change.byName } : null;
}

async function SettingsSection({ tab, method }: { tab: Tab; method: (typeof METHODS)[number] }) {
  if (tab === "zones") {
    const zones = await listDeliveryZones();
    return (
      <DeliveryZones
        zones={zones.map((zone) => ({
          id: zone.id,
          name: zone.name,
          areas: zone.areas,
          fee: zone.fee,
          minOrder: zone.minOrder,
          freeDeliveryAbove: zone.freeDeliveryAbove,
          sameDayAllowed: zone.sameDayAllowed,
          extraLeadTimeHours: zone.extraLeadTimeHours,
          isActive: zone.isActive,
          isSample: zone.isSample,
        }))}
      />
    );
  }

  if (tab === "slots") {
    const slots = (await listTimeSlots()).map((slot) => ({ id: slot.id, method: slot.method, dayOfWeek: slot.dayOfWeek, start: slot.start, end: slot.end, capacity: slot.capacity, isActive: slot.isActive }));
    const count = (value: "DELIVERY" | "PICKUP") => slots.filter((slot) => slot.method === value).length;
    return (
      <TimeSlots
        slots={slots}
        method={method === "pickup" ? "PICKUP" : "DELIVERY"}
        methodTabs={
          <LinkTabs
            label="Delivery or pickup"
            tabs={[
              { href: hrefWith(PATH, { tab: "slots" }), label: "Delivery", active: method === "delivery", count: count("DELIVERY") },
              { href: hrefWith(PATH, { tab: "slots", method: "pickup" }), label: "Pickup", active: method === "pickup", count: count("PICKUP") },
            ]}
          />
        }
      />
    );
  }

  if (tab === "closures") {
    const today = dateKeyAt(new Date());
    const closures = await listClosures();
    const booked = await countOrdersOnDates(closures.filter((closure) => closure.date >= today).map((closure) => closure.date));
    return <Closures closures={closures.map((closure) => ({ id: closure.id, date: closure.date, reason: closure.reason, appliesTo: closure.appliesTo }))} booked={booked} today={today} />;
  }

  if (tab === "pickup") {
    const locations = await listPickupLocations();
    return (
      <PickupLocations
        locations={locations.map((location) => ({ id: location.id, name: location.name, address: location.address, instructions: location.instructions, isActive: location.isActive, isSample: location.isSample }))}
      />
    );
  }

  const { values, changes } = await getSettingsForEdit();
  const change = (key: SettingsKey) => changeView(changes[key]);

  if (tab === "hours") {
    const slots = await listTimeSlots();
    const slotsConfigured = { delivery: slots.some((slot) => slot.method === "DELIVERY" && slot.isActive), pickup: slots.some((slot) => slot.method === "PICKUP" && slot.isActive) };
    return <HoursForm value={values.hours} change={change("hours")} slotsConfigured={slotsConfigured} />;
  }
  if (tab === "preparation") return <PreparationForm value={values.orderPreparation} change={change("orderPreparation")} />;
  if (tab === "tax") return <TaxForm value={values.tax} change={change("tax")} />;
  if (tab === "payments") {
    const setup = getSetupStatus();
    return (
      <div className="grid min-w-0 gap-6">
        <PaymentProviderStatus setup={setup.payments} />
        <PaymentsForm value={values.payments} change={change("payments")} />
      </div>
    );
  }
  if (tab === "notifications") {
    const setup = getSetupStatus();
    const businessEmail = !values.business.isPlaceholder && values.business.email ? values.business.email : null;
    return <NotificationsForm value={values.notifications} change={change("notifications")} email={setup.email} businessEmail={businessEmail} />;
  }
  return <BusinessForm value={values.business} change={change("business")} />;
}

export default async function AdminSettingsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await requireStaff("settings:write", PATH);
  const params = await searchParams;
  const tab: Tab = readEnum(params, "tab", TAB_KEYS) ?? "business";
  const method = readEnum(params, "method", METHODS) ?? "delivery";
  const deliveryAllowed = can(user, "delivery:configure");

  return (
    <div className="min-w-0">
      <PageHeader title="Settings" description="Your business details, opening hours, tax, payments, staff alerts and delivery set-up. Only the owner's account can change these." />
      <div className="grid min-w-0 gap-6">
        <ActiveTabScroller active={`${tab}-${method}`} className="grid min-w-0 gap-3">
          {TAB_GROUPS.map((group) => (
            <div key={group.label} className="flex min-w-0 flex-col gap-1.5 md:flex-row md:items-center md:gap-4">
              <p aria-hidden="true" className="text-eyebrow shrink-0 text-muted md:w-20">
                {group.label}
              </p>
              <LinkTabs
                label={group.nav}
                tabs={TABS.filter((entry) => group.tabs.includes(entry.key)).map((entry) => ({ href: hrefWith(PATH, { tab: entry.key === "business" ? undefined : entry.key }), label: entry.label, active: entry.key === tab }))}
              />
            </div>
          ))}
        </ActiveTabScroller>
        {DELIVERY_TABS.includes(tab) && !deliveryAllowed ? (
          <Alert tone="warning" title="Delivery set-up is not available to your account">
            Changing delivery zones, time slots, closures and pickup locations needs the delivery set-up permission. Ask the owner if something needs changing.
          </Alert>
        ) : (
          <SettingsSection tab={tab} method={method} />
        )}
      </div>
    </div>
  );
}
