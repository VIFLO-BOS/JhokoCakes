// See next-cache.js.
export function redirect(url) {
  const error = new Error(`NEXT_REDIRECT:${url}`);
  error.digest = `NEXT_REDIRECT;replace;${url};307;`;
  throw error;
}
export function notFound() {
  const error = new Error("NEXT_NOT_FOUND");
  error.digest = "NEXT_HTTP_ERROR_FALLBACK;404";
  throw error;
}
export function unstable_rethrow(error) {
  if (error && typeof error === "object" && typeof error.digest === "string" && error.digest.startsWith("NEXT_")) throw error;
}
