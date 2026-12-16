"use client";

import { useEffect } from "react";
import { ErrorState } from "@/components/data/error-state";

/** A settings section failed to load. Details stay on the server; the owner can retry. */
export default function SettingsError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="grid min-w-0 gap-4">
      <h1 className="text-h2">Settings</h1>
      <ErrorState title="Settings could not be loaded" description="Something went wrong on our side. Nothing has been changed. Try again in a moment." retry={reset} />
    </div>
  );
}
