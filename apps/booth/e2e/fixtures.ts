import { expect, test as base } from "@playwright/test";

/**
 * Every browser test imports `test` from here. An automatic fixture records each Content Security
 * Policy violation on every page the test opens, across navigations, and fails the test when any
 * was seen. So the studio, export and audit journeys are checked for refused styles and scripts too,
 * and so is any test added later.
 *
 * A test that causes a violation on purpose sets `test.use({ cspViolationsAllowed: true })`.
 */
type CspOptions = { cspViolationsAllowed: boolean };
type CspFixtures = { cspViolations: string[] };

export const test = base.extend<CspOptions & CspFixtures>({
  cspViolationsAllowed: [false, { option: true }],
  cspViolations: [
    async ({ page, cspViolationsAllowed }, use, testInfo) => {
      const seen: string[] = [];
      await page.exposeFunction("__gnCspViolation", (entry: string) => {
        seen.push(entry);
      });
      await page.addInitScript(() => {
        document.addEventListener("securitypolicyviolation", (e) => {
          const report = (window as unknown as { __gnCspViolation: (s: string) => void })
            .__gnCspViolation;
          void report(
            `${e.effectiveDirective} ${e.blockedURI || "inline"} on ${location.pathname}`,
          );
        });
      });
      await use(seen);
      if (!cspViolationsAllowed && testInfo.status === testInfo.expectedStatus) {
        expect(seen, "the page refused a style or script under its CSP").toEqual([]);
      }
    },
    { auto: true },
  ],
});

export { expect };
