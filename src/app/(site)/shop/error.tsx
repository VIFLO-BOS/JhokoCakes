"use client";

import { SegmentError } from "@/components/shop/segment-error";

export default function ShopError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <SegmentError {...props} />;
}
