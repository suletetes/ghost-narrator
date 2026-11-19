import { expect, test } from "./fixtures";
import { axeViolations } from "./axe";
import { E2E_PROJECT_IDS } from "../lib/e2e";

/** Routes that render without a project id or a server call. */
const PUBLIC_ROUTES = ["/", "/about", "/demo", "/states", "/usher"];

test.describe("flat prototype routes redirect with 308 (D-016)", () => {
  for (const path of ["/projects", "/studio", "/settings", "/studio/audit"]) {
    test(`${path} answers 308 to /app`, async ({ request }) => {
      const res = await request.get(path, { maxRedirects: 0 });
      expect(res.status()).toBe(308);
      expect(res.headers()["location"]).toBe("/app");
    });
  }
});

test.describe("axe, WCAG 2.2 AA tags, no serious or critical violation", () => {
  for (const path of PUBLIC_ROUTES) {
    test(`${path}`, async ({ page }, testInfo) => {
      await page.goto(path);
      expect(await axeViolations(page, testInfo, path)).toEqual([]);
    });
  }
});

// Every test here and in journeys.spec.ts fails on any CSP violation (e2e/fixtures.ts). This test
// makes one on purpose and checks that the fixture records it, so that check can fail.
test.describe("CSP fixture", () => {
  test.use({ cspViolationsAllowed: true });

  test("records a style element without the nonce as a style-src-elem violation", async ({
    page,
    cspViolations,
  }) => {
    await page.goto("/");
    await page.evaluate(() => {
      const style = document.createElement("style");
      style.textContent = "body { outline: 1px solid red; }";
      document.head.append(style);
    });
    await expect.poll(() => cspViolations.length).toBeGreaterThan(0);
    expect(cspViolations[0]).toMatch(/^style-src-elem inline on \/$/);
  });
});

test("reflow: the about page has no horizontal scroll at 320 CSS pixels", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/about");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

/** F09: the same 320 px reflow check on the landing, project list and seeded studio routes. */
test.describe("reflow: no horizontal scroll at 320 CSS pixels", () => {
  for (const path of ["/", "/app"]) {
    test(path, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 800 });
      await page.goto(path);
      if (path === "/app") await expect(page.getByLabel("Title")).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }

  test("/app/[id]", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(`/app/${E2E_PROJECT_IDS.schedule}`);
    // The tabs render only once the studio data has loaded, so this waits for the real page.
    await expect(page.getByRole("tab", { name: "Cues" })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test("keyboard check: the demo reset takes focus and runs with Enter", async ({ page }) => {
  await page.goto("/demo");
  await page.getByRole("button", { name: "Reset the demo" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#gn-live")).toContainText("Demo state reset to initial sample.");
});
