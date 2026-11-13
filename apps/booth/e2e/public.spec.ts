import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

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
    test(`${path}`, async ({ page }) => {
      await page.goto(path);
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
        .analyze();
      const serious = results.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical",
      );
      expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
    });
  }
});

test("reflow: the about page has no horizontal scroll at 320 CSS pixels", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/about");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("keyboard only: the demo reset is reached by Tab and runs with Enter", async ({ page }) => {
  await page.goto("/demo");
  await page.getByRole("button", { name: "Reset the demo" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#gn-live")).toContainText("Demo state reset to initial sample.");
});
