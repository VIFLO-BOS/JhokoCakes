"use client";

import { useEffect } from "react";
import { SectionError } from "@/components/admin/catalog/shared";

/** A coupon failed to load. Details stay on the server; staff can retry. */
export default function CouponError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="grid min-w-0 gap-4">
      <h1 className="text-h2">Coupon</h1>
      <SectionError reset={reset} what="this coupon" />
    </div>
  );
}
