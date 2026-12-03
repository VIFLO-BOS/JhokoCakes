import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = path.dirname(fileURLToPath(import.meta.url));
const stub = (name: string) => path.join(root, "tools", "script-stubs", name);

/**
 * Two projects:
 *   unit         pure functions; no database, no network
 *   integration  real PostgreSQL and MongoDB test databases, and the Paystack simulator
 *
 * Application code runs outside Next.js here, so Next's request-scoped modules are replaced
 * by the stand-ins in tools/script-stubs (the same ones the command-line scripts use).
 */
export default defineConfig({
  resolve: {
    alias: {
      "@": path.join(root, "src"),
      "server-only": path.join(root, "tools", "server-only", "empty.js"),
      "next/cache": stub("next-cache.js"),
      "next/headers": stub("next-headers.js"),
      "next/navigation": stub("next-navigation.js"),
      "next/server": stub("next-server.js"),
    },
  },
  test: {
    environment: "node",
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["tests/unit/**/*.test.ts"],
          setupFiles: ["tests/support/env.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "integration",
          include: ["tests/integration/**/*.test.ts"],
          setupFiles: ["tests/support/env.ts", "tests/support/databases.ts"],
          // One file at a time: the files share two databases and the simulator port.
          // (`fileParallelism` is a root-only option; per project, one fork does the same.)
          pool: "forks",
          poolOptions: { forks: { singleFork: true } },
          testTimeout: 60_000,
          hookTimeout: 120_000,
        },
      },
    ],
  },
});
