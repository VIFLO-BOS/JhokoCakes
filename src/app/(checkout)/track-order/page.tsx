import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { getCurrentUser } from "@/server/auth/session";
import { readParam, type SearchParams } from "@/modules/analytics/params";
import { loadOrderByLink } from "@/modules/account/order-pages";
import { FlowHeader } from "@/components/checkout/flow-header";
import { OrderTracking } from "@/components/checkout/order-tracking";
import { FLOW_PAGE, FLOW_PAGE_NARROW, PANEL, TEXT_LINK } from "@/components/checkout/styles";
import { TrackOrderForm } from "@/components/checkout/track-order-form";
import { Alert } from "@/components/ui/alert";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<SearchParams> };

/** The lookup form can be found by search engines; an order opened by its private link never is. */
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const params = await searchParams;
  if (readParam(params, "order")) return { title: "Track your order", robots: { index: false, follow: false } };
  return pageMetadata({ title: "Track your order", description: "Follow a Jhoko Cakes order with its order number and the email address or phone number used at checkout.", path: "/track-order" });
}

/**
 * Order tracking (ARCHITECTURE §6.2): the private link from an order email (`?order&t`), the owner
 * signed in, or a lookup by order number plus the email or phone used at checkout.
 */
export default async function TrackOrderPage({ searchParams }: Props) {
  const params = await searchParams;
  const orderNumber = readParam(params, "order");
  const token = readParam(params, "t") || null;
  const user = await getCurrentUser();

  if (orderNumber) {
    const order = await loadOrderByLink({ orderNumber }, { userId: user?.id ?? null, token });
    if (order) {
      return (
        <div className={FLOW_PAGE}>
          <OrderTracking order={order} accountHref={user && order.userId === user.id ? `/account/orders/${order.id}` : null} />
        </div>
      );
    }
  }

  return (
    <div className={FLOW_PAGE_NARROW}>
      <FlowHeader tag="Order tracking" title="Track your order" lead="Enter your order number and the email address or phone number you used at checkout. We will show you where your order is." />

      {orderNumber ? (
        <Alert tone="warning" role="status" className="mt-6 max-w-[40rem]" title="That link did not open an order">
          It may be incomplete or out of date. Look the order up below instead.
        </Alert>
      ) : null}

      <div className={cn(PANEL, "mt-8 max-w-[40rem] sm:p-8")}>
        <TrackOrderForm defaultOrderNumber={orderNumber.toUpperCase().slice(0, 30)} />
      </div>

      <div className="mt-8 grid max-w-[40rem] gap-4 text-[0.9375rem] text-fg-60 sm:grid-cols-2">
        <p>
          {user ? (
            <>
              Every order you have placed is also in{" "}
              <Link href="/account/orders" className={TEXT_LINK}>
                your account
              </Link>
              .
            </>
          ) : (
            <>
              Have an account?{" "}
              <Link href="/login?next=%2Faccount%2Forders" className={TEXT_LINK}>
                Sign in
              </Link>{" "}
              to see every order you have placed.
            </>
          )}
        </p>
        <p>
          Cannot find your order number?{" "}
          <Link href="/contact" className={TEXT_LINK}>
            Contact us
          </Link>{" "}
          and we will look it up for you.
        </p>
      </div>
    </div>
  );
}
