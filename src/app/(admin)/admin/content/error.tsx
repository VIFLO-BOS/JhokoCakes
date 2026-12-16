"use client";

import { useEffect } from "react";
import { SectionError } from "@/components/admin/catalog/shared";

/** A content tab failed to load. Nothing is lost; staff can retry. */
export default function ContentError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="grid min-w-0 gap-4">
      <h1 className="text-h2">Site content</h1>
      <SectionError reset={reset} what="this content" />
    </div>
  );
}
