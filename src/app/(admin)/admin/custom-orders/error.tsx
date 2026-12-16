"use client";

import { useEffect } from "react";
import { SectionError } from "@/components/admin/catalog/shared";

/** The request list failed to load. Nothing is lost; staff can retry. */
export default function CustomOrdersError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="grid min-w-0 gap-4">
      <h1 className="text-h2">Custom orders</h1>
      <SectionError reset={reset} what="the custom requests" />
    </div>
  );
}
