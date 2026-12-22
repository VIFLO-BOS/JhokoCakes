"use client";

import { ContentError } from "@/components/content/content-error";

export default function TermsError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <ContentError {...props} title="We could not load the terms" />;
}
