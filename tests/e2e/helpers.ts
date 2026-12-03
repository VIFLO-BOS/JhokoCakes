import { expect, type Page } from "@playwright/test";

/** The widths every public page is checked at (ARCHITECTURE §17). 250px is the smallest supported. */
export const WIDTHS = [250, 320, 375, 430, 768, 1024, 1440, 1920] as const;

export const DEMO_PASSWORD = "JhokoCakes2026!";
export const ACCOUNTS = {
  customer: "customer@jhokocakes.test",
  staff: "staff@jhokocakes.test",
  manager: "manager@jhokocakes.test",
  admin: "admin@jhokocakes.test",
} as const;

/** Signs in through the auth API so tests do not depend on the login form's markup. */
export async function signIn(page: Page, who: keyof typeof ACCOUNTS): Promise<void> {
  const origin = new URL(page.url() === "about:blank" ? "http://localhost:3000" : page.url()).origin;
  const response = await page.request.post("/api/auth/sign-in/email", {
    data: { email: ACCOUNTS[who], password: DEMO_PASSWORD },
    headers: { Origin: origin },
  });
  expect(response.ok(), `sign-in as ${who}`).toBe(true);
}

/** Elements that push the page wider than the viewport, ignoring content clipped by its own scroll container. */
export async function horizontalOverflow(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const doc = document.documentElement;
    const limit = doc.clientWidth;
    if (doc.scrollWidth <= limit + 1) return [];
    const clipped = (element: Element) => {
      for (let parent = element.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
        if (getComputedStyle(parent).overflowX !== "visible" && parent.getBoundingClientRect().right <= limit + 1) return true;
      }
      return false;
    };
    const offenders: string[] = [];
    for (const element of document.querySelectorAll("body *")) {
      const rect = element.getBoundingClientRect();
      if (rect.width === 0 || rect.right <= limit + 1 || getComputedStyle(element).position === "fixed" || clipped(element)) continue;
      offenders.push(`${element.tagName.toLowerCase()}.${String((element as HTMLElement).className).slice(0, 60)} (right edge ${Math.round(rect.right)}px)`);
      if (offenders.length >= 5) break;
    }
    return offenders.length ? offenders : [`document is ${doc.scrollWidth}px wide in a ${limit}px viewport`];
  });
}
