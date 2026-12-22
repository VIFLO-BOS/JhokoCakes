"use client";

import { ContentError } from "@/components/content/content-error";

export default function CustomRequestError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <ContentError {...props} title="We could not load your request" description="Something went wrong on our side. Your request and messages are safe. Please try again in a moment." />;
}
