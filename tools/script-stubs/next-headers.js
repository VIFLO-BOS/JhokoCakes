// See next-cache.js. Outside a request there are no cookies or headers.
//
// Tests simulate visitors: `withVisitor()` (tests/support/visitor.ts) runs code inside an
// AsyncLocalStorage scope holding that visitor's own cookie jar and headers, so several
// visitors can act in parallel. Outside such a scope a single shared jar is used.
import { AsyncLocalStorage } from "node:async_hooks";

globalThis.__jhokoRequestStore ??= new AsyncLocalStorage();

function state() {
  const scoped = globalThis.__jhokoRequestStore.getStore();
  if (scoped) return scoped;
  globalThis.__jhokoTestRequest ??= { cookies: new Map(), headers: new Headers() };
  return globalThis.__jhokoTestRequest;
}

export async function cookies() {
  const jar = state().cookies;
  return {
    get: (name) => (jar.has(name) ? { name, value: jar.get(name) } : undefined),
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    has: (name) => jar.has(name),
    set: (name, value) => void jar.set(typeof name === "string" ? name : name.name, typeof name === "string" ? value : name.value),
    delete: (name) => void jar.delete(typeof name === "string" ? name : name.name),
  };
}

export async function headers() {
  const current = state();
  // Better Auth reads the session from the Cookie header; mirror the jar into it.
  const result = new Headers(current.headers);
  if (current.cookies.size > 0) result.set("cookie", [...current.cookies].map(([name, value]) => `${name}=${value}`).join("; "));
  return result;
}
