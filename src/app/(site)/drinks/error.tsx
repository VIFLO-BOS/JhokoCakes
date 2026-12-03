"use client";

import { SegmentError } from "@/components/shop/segment-error";

export default function DrinksCollectionError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <SegmentError {...props} title="We could not load this collection" />;
}
