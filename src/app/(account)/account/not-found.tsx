import Link from "next/link";
import { SearchX } from "lucide-react";
import { ArrowLink } from "@/components/brand/arrow-button";
import { PageHeader } from "@/components/data/page-header";
import { Button } from "@/components/ui/button";

/**
 * An order or request that is not in this account: it does not exist, or it belongs to someone
 * else. Both read the same, so nothing is revealed about other people's orders.
 */
export default function AccountNotFound() {
  return (
    <div className="min-w-0">
      <PageHeader title="We could not find that in your account" />
      <div className="flex min-w-0 flex-col items-start gap-4 rounded-card bg-white p-4 shadow-card 2xs:p-5 sm:p-7">
        <span aria-hidden className="grid size-12 place-items-center rounded-full bg-ivory-deep text-cocoa">
          <SearchX className="size-5" />
        </span>
        <p className="max-w-[60ch] text-cocoa">
          The link may be old or mistyped, or it may belong to a different account. If you placed an order as a guest, open it from the email we sent, or track it with your order number.
        </p>
        <div className="flex w-full flex-col gap-2 2xs:w-auto 2xs:flex-row 2xs:flex-wrap">
          <ArrowLink href="/account/orders">Your orders</ArrowLink>
          <Button asChild variant="secondary">
            <Link href="/track-order">Track an order</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
