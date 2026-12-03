import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { WIDTHS, horizontalOverflow, signIn } from "./helpers";

/**
 * Every page, at every width from 250px up: no horizontal page scroll, a single h1,
 * no broken images, and no serious accessibility violations (checked at 375px).
 */

const PUBLIC = [
  "/",
  "/shop",
  "/shop/cakes",
  "/cakes",
  "/small-chops",
  "/drinks",
  "/product/red-velvet-celebration-cake",
  "/product/zobo-hibiscus-drink",
  "/product/tiered-wedding-cake",
  "/custom-order",
  "/about",
  "/gallery",
  "/contact",
  "/faq",
  "/delivery",
  "/privacy",
  "/terms",
  "/cart",
  "/track-order",
  "/login",
  "/register",
  "/forgot-password",
];

const CUSTOMER = ["/account", "/account/orders", "/account/profile", "/account/addresses", "/account/wishlist", "/account/payments", "/account/notifications", "/account/custom-orders"];

const STAFF = [
  "/admin",
  "/admin/orders",
  "/admin/custom-orders",
  "/admin/payments",
  "/admin/customers",
  "/admin/products",
  "/admin/products/new",
  "/admin/categories",
  "/admin/inventory",
  "/admin/promotions",
  "/admin/reviews",
  "/admin/content",
  "/admin/messages",
  "/admin/settings",
  "/admin/team",
];

async function checkPage(page: import("@playwright/test").Page, path: string, width: number) {
  await page.setViewportSize({ width, height: 900 });
  const response = await page.goto(path, { waitUntil: "domcontentloaded" });
  expect(response?.status(), `${path} responds`).toBeLessThan(400);
  await page.waitForLoadState("load");
  expect(await horizontalOverflow(page), `${path} at ${width}px must not scroll sideways`).toEqual([]);
  expect(await page.locator("h1").count(), `${path} has one h1`).toBe(1);
  const broken = await page.evaluate(() => [...document.images].filter((image) => image.complete && image.naturalWidth === 0 && image.loading !== "lazy").map((image) => image.src));
  expect(broken, `${path} has no broken images`).toEqual([]);
}

test.describe("public pages", () => {
  for (const path of PUBLIC) {
    test(`${path} fits every width`, async ({ page }) => {
      for (const width of WIDTHS) await checkPage(page, path, width);
    });
  }
});

test.describe("customer account", () => {
  for (const path of CUSTOMER) {
    test(`${path} fits narrow and wide screens`, async ({ page }) => {
      await signIn(page, "customer");
      for (const width of [250, 375, 1280]) await checkPage(page, path, width);
    });
  }
});

test.describe("staff dashboard", () => {
  for (const path of STAFF) {
    test(`${path} fits narrow and wide screens`, async ({ page }) => {
      await signIn(page, "admin");
      for (const width of [250, 375, 1280]) await checkPage(page, path, width);
    });
  }
});

test.describe("accessibility", () => {
  for (const path of ["/", "/shop", "/product/red-velvet-celebration-cake", "/custom-order", "/cart", "/login", "/contact"]) {
    test(`${path} has no serious accessibility violations`, async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 900 });
      await page.goto(path, { waitUntil: "load" });
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      const serious = results.violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical");
      expect(serious.map((violation) => `${violation.id}: ${violation.nodes.length} element(s) — ${violation.help}`)).toEqual([]);
    });
  }
});
