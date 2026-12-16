"use client";

import { useEffect } from "react";
import { SectionError } from "@/components/admin/catalog/shared";

/** The categories or templates failed to load. Details stay on the server; staff can retry. */
export default function CategoriesError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="grid min-w-0 gap-4">
      <h1 className="text-h2">Categories</h1>
      <SectionError reset={reset} what="the categories" />
    </div>
  );
}
