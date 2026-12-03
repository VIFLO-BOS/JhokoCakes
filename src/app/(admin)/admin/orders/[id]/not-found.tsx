import Link from "next/link";
import { PackageSearch } from "lucide-react";
import { EmptyState } from "@/components/data/empty-state";
import { buttonVariants } from "@/components/ui/button";

/** An order id that does not exist (or is not an order id at all). */
export default function OrderNotFound() {
  return (
    <div className="grid min-w-0 gap-6">
      <h1 className="text-h2">Order not found</h1>
      <EmptyState
        icon={<PackageSearch />}
        title="There is no order at this address"
        description="It may have been mistyped. Search the order list by order number, name, email or phone."
        action={
          <Link href="/admin/orders" className={buttonVariants()}>
            All orders
          </Link>
        }
      />
    </div>
  );
}
