"use client";

import { ContentError } from "@/components/content/content-error";

export default function QuoteError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <ContentError {...props} title="We could not load your quotation" description="Something went wrong on our side. Your quotation is safe. Please try again in a moment." />;
}
