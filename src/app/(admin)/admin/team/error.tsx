"use client";

import { ErrorState } from "@/components/data/error-state";

/** Shown when the team list cannot be loaded. */
export default function TeamError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="min-w-0">
      <h1 className="text-h2 mb-6">Team</h1>
      <ErrorState title="The team could not be loaded" description="We could not read the list of team members right now. Please try again in a moment." retry={reset} />
    </div>
  );
}
