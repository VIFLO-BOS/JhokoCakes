import Link from "next/link";
import { UserX } from "lucide-react";
import { EmptyState } from "@/components/data/empty-state";
import { buttonVariants } from "@/components/ui/button";

/** An id that is not a customer account: unknown, mistyped, or a staff account. */
export default function CustomerNotFound() {
  return (
    <div className="grid min-w-0 gap-6">
      <h1 className="text-h2">Customer not found</h1>
      <EmptyState
        icon={<UserX />}
        title="There is no customer at this address"
        description="It may have been mistyped, or it belongs to a staff account. Search the customer list by name, email or phone."
        action={
          <Link href="/admin/customers" className={buttonVariants()}>
            All customers
          </Link>
        }
      />
    </div>
  );
}
