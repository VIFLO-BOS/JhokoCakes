import type { AsyncLocalStorage } from "node:async_hooks";

/**
 * Simulated visitors for integration tests. Each visitor has its own cookie jar, so a cart
 * created by one is invisible to another, and several can check out at the same moment.
 *
 *   const ada = visitor();
 *   await ada.run(() => addToCart({...}));
 */

type RequestState = { cookies: Map<string, string>; headers: Headers };

function store(): AsyncLocalStorage<RequestState> {
  const existing = (globalThis as { __jhokoRequestStore?: AsyncLocalStorage<RequestState> }).__jhokoRequestStore;
  if (!existing) throw new Error("The next/headers stand-in has not been loaded yet. Import an application module first.");
  return existing;
}

export type Visitor = { cookies: Map<string, string>; run: <T>(work: () => Promise<T>) => Promise<T> };

export function visitor(ip = `10.0.0.${Math.floor(Math.random() * 250) + 1}`): Visitor {
  const state: RequestState = { cookies: new Map(), headers: new Headers({ "x-forwarded-for": ip, "user-agent": "vitest" }) };
  return {
    cookies: state.cookies,
    run: (work) => store().run(state, work),
  };
}
