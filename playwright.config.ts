import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests against a running app (ARCHITECTURE §21).
 *
 *   pnpm dev:stack     (app on :3000 and the Paystack simulator on :4010)
 *   pnpm test:e2e
 *
 * The suite uses the seeded development data and demo accounts (pnpm seed).
 */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 120_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    navigationTimeout: 90_000,
    actionTimeout: 20_000,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
