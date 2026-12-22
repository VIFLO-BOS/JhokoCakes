import { SearchX } from "lucide-react";
import { StatusPage } from "@/components/checkout/status-hero";
import { PillLink } from "@/components/noir/pill-button";

/**
 * Shown when an order link does not open an order: the order does not exist, the private token is
 * missing or wrong, or the visitor is signed in to a different account. The wording is the same in
 * every case, so a link cannot be used to learn whether an order number exists.
 */
export function OrderLinkProblem({ signedIn, returnTo, title = "We could not open this order" }: { signedIn: boolean; returnTo: string; title?: string }) {
  return (
    <StatusPage
      tone="neutral"
      icon={<SearchX />}
      title={title}
      actions={
        <>
          <PillLink href="/track-order">Find your order</PillLink>
          {signedIn ? (
            <PillLink href="/account/orders" variant="outline">
              Your orders
            </PillLink>
          ) : (
            <PillLink href={`/login?next=${encodeURIComponent(returnTo)}`} variant="outline">
              Sign in
            </PillLink>
          )}
        </>
      }
    >
      <p>
        The link may be incomplete or out of date. Open it again from your order email, or find the order with its number and the email address or phone number you used at checkout.
      </p>
    </StatusPage>
  );
}
