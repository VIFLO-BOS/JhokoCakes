import { SearchX } from "lucide-react";
import { ACCOUNT_PANEL, AccountHeader } from "@/components/account/account-header";
import { PillLink } from "@/components/noir/pill-button";
import { cn } from "@/lib/utils";

/**
 * An order or request that is not in this account: it does not exist, or it belongs to someone
 * else. Both read the same, so nothing is revealed about other people's orders.
 */
export default function AccountNotFound() {
  return (
    <div className="min-w-0">
      <AccountHeader title="We could not find that in your account" />
      <div className={cn(ACCOUNT_PANEL, "flex flex-col items-start gap-4")}>
        <span aria-hidden className="grid size-12 place-items-center rounded-full border border-hair-10 bg-noir-tile text-fg-60">
          <SearchX className="size-5" />
        </span>
        <p className="max-w-[60ch] text-fg-80">
          The link may be old or mistyped, or it may belong to a different account. If you placed an order as a guest, open it from the email we sent, or track it with your order number.
        </p>
        <div className="flex w-full flex-col gap-2 xs:w-auto xs:flex-row xs:flex-wrap">
          <PillLink href="/account/orders">Your orders</PillLink>
          <PillLink href="/track-order" variant="outline">
            Track an order
          </PillLink>
        </div>
      </div>
    </div>
  );
}
