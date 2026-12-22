"use client";

import { ContentError } from "@/components/content/content-error";

export default function CustomOrderError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <ContentError {...props} title="The custom order form did not load" description="Something went wrong on our side. Please try again in a moment, or contact us and we will take your request directly." />;
}
