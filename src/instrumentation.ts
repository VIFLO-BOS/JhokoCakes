/**
 * Runs once when the server starts. Validating the environment here means a bad
 * configuration fails at boot with a clear message, not on a customer's first request.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { assertEnv } = await import("@/server/env");
  assertEnv();
}
