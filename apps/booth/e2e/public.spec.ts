import { expect, test } from "@playwright/test";
import { axeViolations } from "./axe";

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

test.describe("CSP: no style or script is refused on the public pages", () => {
  for (const path of PUBLIC_ROUTES) {
    test(`${path}`, async ({ page }) => {
      await page.addInitScript(() => {
        const seen: string[] = [];
        (window as unknown as { __cspViolations: string[] }).__cspViolations = seen;
        document.addEventListener("securitypolicyviolation", (e) => {
          seen.push(`${e.effectiveDirective} ${e.blockedURI}`);
        });
      });
      await page.goto(path);
      await page.waitForLoadState("load");
      // Some pages poll, so the network never goes idle. A short wait covers late style inserts.
      await page.waitForTimeout(1000);
      const violations = await page.evaluate(
        () => (window as unknown as { __cspViolations: string[] }).__cspViolations,
      );
      expect(violations).toEqual([]);
    });
  }

  test("refuses a style element without the nonce, so the check above can fail", async ({
    page,
  }) => {
    await page.goto("/");
    const refused = await page.evaluate(
      () =>
        new Promise<string>((resolve) => {
          document.addEventListener("securitypolicyviolation", (e) =>
            resolve(e.effectiveDirective),
          );
          const style = document.createElement("style");
          style.textContent = "body { outline: 1px solid red; }";
          document.head.append(style);
          setTimeout(() => resolve("none"), 2000);
        }),
    );
    expect(refused).toBe("style-src-elem");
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

test("keyboard check: the demo reset takes focus and runs with Enter", async ({ page }) => {
  await page.goto("/demo");
  await page.getByRole("button", { name: "Reset the demo" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#gn-live")).toContainText("Demo state reset to initial sample.");
});
