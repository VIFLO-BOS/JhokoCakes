import Link from "next/link";
import { SearchX } from "lucide-react";
import { EmptyState } from "@/components/data/empty-state";
import { buttonVariants } from "@/components/ui/button";

/** A request id or reference that does not exist. */
export default function CustomOrderNotFound() {
  return (
    <div className="grid min-w-0 gap-6">
      <h1 className="text-h2">Request not found</h1>
      <EmptyState
        icon={<SearchX />}
        title="There is no custom request at this address"
        description="It may have been mistyped. Search the list by reference (JCR-…), name or email."
        action={
          <Link href="/admin/custom-orders?status=all" className={buttonVariants()}>
            All custom orders
          </Link>
        }
      />
    </div>
  );
}
