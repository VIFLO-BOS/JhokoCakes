import type { Metadata } from "next";
import { getCurrentUser } from "@/server/auth/session";
import { readParam, type SearchParams } from "@/modules/analytics/params";
import { loadConfirmation } from "@/modules/account/order-pages";
import { OrderConfirmation } from "@/components/checkout/order-confirmation";
import { OrderLinkProblem } from "@/components/checkout/order-link-problem";
import { FLOW_PAGE } from "@/components/checkout/styles";

export const metadata: Metadata = { title: "Order confirmation", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Where Paystack sends the customer back (`?order&t&reference`), and where an order with nothing to
 * pay lands. The payment named in the address is verified with the provider before anything is shown
 * (ARCHITECTURE §10.7); the address itself never says whether a payment worked.
 */
export default async function OrderConfirmationPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const orderNumber = readParam(params, "order");
  const token = readParam(params, "t") || null;
  const reference = readParam(params, "reference") || readParam(params, "trxref") || null;
  const user = await getCurrentUser();

  const data = orderNumber ? await loadConfirmation(orderNumber, { userId: user?.id ?? null, token }, reference) : null;
  if (!data) {
    const query = new URLSearchParams();
    if (orderNumber) query.set("order", orderNumber);
    if (token) query.set("t", token);
    return <OrderLinkProblem signedIn={Boolean(user)} returnTo={`/order-confirmation${query.size ? `?${query}` : ""}`} />;
  }

  return (
    <div className={FLOW_PAGE}>
      <OrderConfirmation order={data.order} attempt={data.attempt} signedIn={Boolean(user)} ownsOrder={Boolean(user && data.order.userId === user.id)} />
    </div>
  );
}
