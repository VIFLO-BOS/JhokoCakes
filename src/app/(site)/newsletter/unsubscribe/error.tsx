"use client";

import { ContentError } from "@/components/content/content-error";

export default function UnsubscribeError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <ContentError {...props} title="This page did not load" description="Something went wrong on our side. Please try again in a moment, or contact us and we will remove your address." />;
}
