import { expect, test } from "@playwright/test";
import { horizontalOverflow, signIn } from "./helpers";

/**
 * The journeys that matter most, driven through the real interface on a phone-sized screen.
 * Needs the Paystack simulator running (pnpm dev:stack).
 */

test.use({ viewport: { width: 375, height: 812 } });

test("a guest buys a customised cake and pays", async ({ page }) => {
  await page.goto("/product/red-velvet-celebration-cake");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Red velvet");

  // Add with the default choices plus a message.
  const message = page.getByLabel(/message on the cake/i);
  if (await message.count()) await message.fill("Happy 30th");
  await page.getByRole("button", { name: /add to cart/i }).first().click();
  await expect(page.getByRole("dialog")).toContainText("Red velvet");

  await page.goto("/checkout");
  expect(await horizontalOverflow(page)).toEqual([]);
  await page.getByLabel(/^name|full name|your name/i).first().fill("Playwright Guest");
  await page.getByLabel(/email/i).first().fill(`guest-${Date.now()}@example.test`);
  await page.getByLabel(/phone/i).first().fill("0803 123 4567");
  await page.getByText(/^pickup$/i).first().click();

  // First available date and window.
  const window = page.getByRole("radio", { name: /AM|PM/ }).and(page.locator(":not([disabled])")).first();
  await window.check({ force: true });
  await page.getByRole("checkbox", { name: /terms/i }).check({ force: true });
  await page.getByRole("button", { name: /^pay/i }).click();

  // The simulator's payment page.
  await page.waitForURL(/localhost:4010\/pay\//);
  await page.getByRole("button", { name: /pay successfully/i }).click();

  await page.waitForURL(/order-confirmation/);
  await expect(page.getByText(/confirmed/i).first()).toBeVisible({ timeout: 60_000 });
});

test("a declined payment can be retried", async ({ page }) => {
  await page.goto("/product/zobo-hibiscus-drink");
  await page.getByRole("button", { name: /add to cart/i }).first().click();
  await page.goto("/checkout");
  await page.getByLabel(/^name|full name|your name/i).first().fill("Playwright Retry");
  await page.getByLabel(/email/i).first().fill(`retry-${Date.now()}@example.test`);
  await page.getByLabel(/phone/i).first().fill("0803 123 4567");
  await page.getByText(/^pickup$/i).first().click();
  await page.getByRole("radio", { name: /AM|PM/ }).first().check({ force: true });
  await page.getByRole("checkbox", { name: /terms/i }).check({ force: true });
  await page.getByRole("button", { name: /^pay/i }).click();
  await page.waitForURL(/localhost:4010\/pay\//);
  await page.getByRole("button", { name: /decline the payment/i }).click();

  await page.waitForURL(/order-confirmation/);
  await page.getByRole("link", { name: /try again|pay now|complete payment/i }).first().click();
  await page.waitForURL(/\/pay\//);
  await page.getByRole("button", { name: /pay/i }).first().click();
  await page.waitForURL(/localhost:4010\/pay\//);
  await page.getByRole("button", { name: /pay successfully/i }).click();
  await page.waitForURL(/order-confirmation/);
  await expect(page.getByText(/confirmed/i).first()).toBeVisible({ timeout: 60_000 });
});

test("signed-out visitors are sent to sign in, and customers never see the dashboard", async ({ page }) => {
  await page.goto("/account/orders");
  await expect(page).toHaveURL(/\/login\?next=%2Faccount%2Forders/);

  await signIn(page, "customer");
  const response = await page.goto("/admin");
  expect(response?.status()).toBe(404);
});

test("staff without the permission cannot open payments", async ({ page }) => {
  await signIn(page, "staff");
  await page.goto("/admin/payments");
  await expect(page).not.toHaveURL(/\/admin\/payments$/);
});
