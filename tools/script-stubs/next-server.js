// See next-cache.js. There is no response to run work after, so callers drain explicitly.
export function after() {
  throw new Error("after() is only available inside a Next.js request");
}
export const NextResponse = {
  json: (body, init) => new Response(JSON.stringify(body), { ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } }),
  next: () => new Response(null),
  redirect: (url, status = 307) => new Response(null, { status, headers: { Location: String(url) } }),
};
