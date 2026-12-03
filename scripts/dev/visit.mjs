// Looks at a page the way a visitor would, for checking work during development.
// Run through the browser-automation tool:
//
//   VISIT_AS=admin VISIT_W=250 VISIT_NAME=products \
//   node C:/Users/user/.claude/skills/browser-automation/browser.mjs \
//     http://localhost:3000/admin/products --script scripts/dev/visit.mjs --timeout 120000
//
// Environment:
//   VISIT_AS     none (default) | customer | staff | manager | admin   — signs in with the seeded demo account first
//   VISIT_W      viewport width  (default 1280). Check 250, 375 and 1280 at least.
//   VISIT_H      viewport height (default 800)
//   VISIT_NAME   file name prefix for screenshots (default "page")
//   VISIT_DIR    folder for screenshots (default .tmp/shots)
//   VISIT_AT     comma-separated scroll offsets to capture (default "0")
//
// Prints: final URL, page height, whether anything overflows the viewport (with the offending
// elements), broken images, and the screenshot paths. Then Read the PNGs to look at them.

import { mkdirSync } from "node:fs";
import path from "node:path";

const ACCOUNTS = {
  customer: "customer@jhokocakes.test",
  staff: "staff@jhokocakes.test",
  manager: "manager@jhokocakes.test",
  admin: "admin@jhokocakes.test",
};

export default async function run(page) {
  const as = process.env.VISIT_AS || "none";
  const width = Number(process.env.VISIT_W || 1280);
  const height = Number(process.env.VISIT_H || 800);
  const name = process.env.VISIT_NAME || "page";
  const dir = path.resolve(process.env.VISIT_DIR || ".tmp/shots");
  const offsets = (process.env.VISIT_AT || "0").split(",").map(Number).filter((value) => Number.isFinite(value));
  mkdirSync(dir, { recursive: true });

  // The tool has already navigated; a protected page will have redirected to sign-in by now,
  // so take the address that was asked for, not the one we ended up on.
  const target = process.argv.find((argument) => argument.startsWith("http://") || argument.startsWith("https://")) ?? page.url();
  await page.setViewportSize({ width, height });

  if (ACCOUNTS[as]) {
    const origin = new URL(target).origin;
    const response = await page.request.post(`${origin}/api/auth/sign-in/email`, {
      data: { email: ACCOUNTS[as], password: "JhokoCakes2026!" },
      headers: { "Content-Type": "application/json", Origin: origin },
    });
    if (!response.ok()) return { error: `Sign-in as ${as} failed: HTTP ${response.status()}`, body: (await response.text()).slice(0, 200) };
    await page.goto(target, { waitUntil: "domcontentloaded" });
  }

  await page.waitForTimeout(1500);
  // Scroll through once so lazy images and reveal animations have fired.
  const total = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < total; y += Math.round(height * 0.7)) {
    await page.evaluate((value) => window.scrollTo(0, value), y);
    await page.waitForTimeout(200);
  }

  const shots = [];
  for (const [index, offset] of offsets.entries()) {
    await page.evaluate((value) => window.scrollTo(0, value), offset);
    await page.waitForTimeout(800);
    const file = path.join(dir, `${name}-${width}-${String(index).padStart(2, "0")}.png`);
    await page.screenshot({ path: file });
    shots.push(file);
  }

  const report = await page.evaluate(() => {
    const doc = document.documentElement;
    const limit = doc.clientWidth;
    const clipped = (element) => {
      for (let parent = element.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
        if (getComputedStyle(parent).overflowX !== "visible" && parent.getBoundingClientRect().right <= limit + 1) return true;
      }
      return false;
    };
    const offenders = [];
    if (doc.scrollWidth > limit + 1) {
      for (const element of document.querySelectorAll("body *")) {
        const rect = element.getBoundingClientRect();
        if (rect.width === 0 || rect.right <= limit + 1) continue;
        if (getComputedStyle(element).position === "fixed" || clipped(element)) continue;
        offenders.push(`${element.tagName.toLowerCase()}.${String(element.className).slice(0, 70)} right=${Math.round(rect.right)} width=${Math.round(rect.width)}`);
      }
    }
    return {
      title: document.title,
      h1: document.querySelector("h1")?.innerText?.slice(0, 80) ?? null,
      pageHeight: doc.scrollHeight,
      overflows: doc.scrollWidth > limit + 1,
      scrollWidth: doc.scrollWidth,
      viewportWidth: limit,
      offenders: offenders.slice(0, 10),
      brokenImages: [...document.images].filter((image) => image.complete && image.naturalWidth === 0).map((image) => (image.currentSrc || image.src).slice(0, 120)).slice(0, 5),
    };
  });

  return { url: page.url(), signedInAs: as, ...report, shots };
}
