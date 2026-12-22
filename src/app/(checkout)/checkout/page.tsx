import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { formatPhone } from "@/lib/phone";
import { getCurrentUser } from "@/server/auth/session";
import { getCartView } from "@/modules/cart";
import { getCheckoutOptions } from "@/modules/checkout";
import { getProfile } from "@/modules/customers";
import { paymentsConfigured } from "@/modules/payments";
import { listDeliveryZones, listPickupLocations } from "@/modules/scheduling";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { FlowHeader } from "@/components/checkout/flow-header";
import { FLOW_PAGE } from "@/components/checkout/styles";

export const metadata: Metadata = { title: "Checkout", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const view = await getCartView();
  if (view.lines.length === 0 || !view.canCheckout) redirect("/cart");

  const user = await getCurrentUser();
  const [profile, zones, pickups] = await Promise.all([user ? getProfile(user.id) : null, listDeliveryZones({ activeOnly: true }), listPickupLocations({ activeOnly: true })]);

  // Delivery unless nothing can be delivered here; the customer can switch.
  const canDeliver = zones.length > 0 && view.lines.every((line) => line.allowsDelivery);
  const canCollect = pickups.length > 0 && view.lines.every((line) => line.allowsPickup);
  const method = canDeliver || !canCollect ? "DELIVERY" : "PICKUP";
  const addresses = profile ? [...profile.addresses].sort((a, b) => Number(b.isDefault) - Number(a.isDefault)) : [];
  const preferred = addresses[0] ?? null;
  const zoneId = method === "DELIVERY" ? (zones.find((zone) => zone.id === preferred?.zoneId)?.id ?? (zones.length === 1 ? zones[0]!.id : null)) : null;
  const options = await getCheckoutOptions({ method, zoneId, date: null });

  const paymentsReady = paymentsConfigured();

  return (
    <div className={FLOW_PAGE}>
      <FlowHeader tag="Checkout" title="Finish your order" lead={paymentsReady ? "Tell us who the order is for, choose delivery or pickup and a date, then pay." : "Tell us who the order is for, then choose delivery or pickup and a date."} className="mb-8" />
      <CheckoutForm
        initialOptions={options}
        zones={zones.map((zone) => ({ id: zone.id, name: zone.name, fee: zone.fee, minOrder: zone.minOrder, freeDeliveryAbove: zone.freeDeliveryAbove, areas: zone.areas }))}
        pickups={pickups.map((location) => ({ id: location.id, name: location.name, address: location.address, instructions: location.instructions }))}
        addresses={addresses}
        defaults={{
          name: user?.name ?? "",
          email: user?.email ?? "",
          phone: profile?.phone ? formatPhone(profile.phone) : "",
          method,
          zoneId,
          addressId: method === "DELIVERY" ? (preferred?.id ?? null) : null,
        }}
        signedInEmail={user?.email ?? null}
        paymentsReady={paymentsReady}
      />
    </div>
  );
}
