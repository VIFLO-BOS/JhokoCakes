"use client";

import { useSyncExternalStore } from "react";

/**
 * Whether the visitor has paused the hero. One button (under the photographs) stops everything that
 * moves there, the carousel and the film, so the choice lives outside both. `null` until they choose.
 */
let choice: boolean | null = null;
const listeners = new Set<() => void>();

export function setHeroPaused(paused: boolean): void {
  choice = paused;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useHeroPaused(): boolean | null {
  return useSyncExternalStore(
    subscribe,
    () => choice,
    () => null,
  );
}
