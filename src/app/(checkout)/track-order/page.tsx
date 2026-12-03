import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
import { getCurrentUser } from "@/server/auth/session";
import { readParam, type SearchParams } from "@/modules/analytics/params";
import { loadOrderByLink } from "@/modules/account/order-pages";
import { OrderTracking } from "@/components/checkout/order-tracking";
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
        <div className="container-page py-8 sm:py-12">
          <OrderTracking order={order} accountHref={user && order.userId === user.id ? `/account/orders/${order.id}` : null} />
        </div>
      );
    }
  }

  return (
    <div className="container-narrow py-10 sm:py-16">
      <p className="text-eyebrow text-champagne-ink">Order tracking</p>
      <h1 className="text-h1 mt-2">Track your order</h1>
      <p className="text-body-lg mt-3 max-w-[56ch] text-cocoa">Enter your order number and the email address or phone number you used at checkout. We will show you where your order is.</p>

      {orderNumber ? (
        <Alert tone="warning" role="status" className="mt-6" title="That link did not open an order">
          It may be incomplete or out of date. Look the order up below instead.
        </Alert>
      ) : null}

      <div className="mt-8 rounded-card bg-white p-4 shadow-card 2xs:p-5 sm:p-8">
        <TrackOrderForm defaultOrderNumber={orderNumber.toUpperCase().slice(0, 30)} />
      </div>

      <div className="mt-8 grid gap-4 text-sm text-cocoa sm:grid-cols-2">
        <p>
          {user ? (
            <>
              Signed in? All your orders are in{" "}
              <Link href="/account/orders" className="font-medium text-espresso underline underline-offset-4">
                your account
              </Link>
              .
            </>
          ) : (
            <>
              Have an account?{" "}
              <Link href="/login?next=%2Faccount%2Forders" className="font-medium text-espresso underline underline-offset-4">
                Sign in
              </Link>{" "}
              to see every order you have placed.
            </>
          )}
        </p>
        <p>
          Cannot find your order number?{" "}
          <Link href="/contact" className="font-medium text-espresso underline underline-offset-4">
            Contact us
          </Link>{" "}
          and we will look it up for you.
        </p>
      </div>
    </div>
  );
}
