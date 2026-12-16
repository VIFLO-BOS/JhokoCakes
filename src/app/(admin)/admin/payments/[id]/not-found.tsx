import Link from "next/link";
import { SearchX } from "lucide-react";
import { EmptyState } from "@/components/data/empty-state";
import { buttonVariants } from "@/components/ui/button";

/** A payment id that does not exist (or is not a payment id at all). */
export default function PaymentNotFound() {
  return (
    <div className="grid min-w-0 gap-6">
      <h1 className="text-h2">Payment not found</h1>
      <EmptyState
        icon={<SearchX />}
        title="There is no payment at this address"
        description="It may have been mistyped. Search the payment list by reference or order number."
        action={
          <Link href="/admin/payments" className={buttonVariants()}>
            All payments
          </Link>
        }
      />
    </div>
  );
}
