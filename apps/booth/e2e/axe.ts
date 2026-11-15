import type { Page, TestInfo } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

/** WCAG 2.2 AA tags, the reference for REQ-A11Y-018. Using them is not a conformance claim. */
const WCAG_22_AA_TAGS = ["wcag2a", "wcag2aa", "wcag22aa"];

/**
 * Runs axe on the page. Counts the violations by impact (REQ-A11Y-011) and stores the counts on the
 * test as an "axe" annotation, so playwright-results.json holds them. Returns the serious and
 * critical violations, which the caller asserts are empty.
 */
export async function axeViolations(
  page: Page,
  testInfo: TestInfo,
  route: string,
): Promise<string[]> {
  const results = await new AxeBuilder({ page }).withTags(WCAG_22_AA_TAGS).analyze();
  const counts = { minor: 0, moderate: 0, serious: 0, critical: 0 };
  for (const v of results.violations) {
    if (v.impact) counts[v.impact] += 1;
  }
  testInfo.annotations.push({
    type: "axe",
    description: `${route}: minor ${counts.minor}, moderate ${counts.moderate}, serious ${counts.serious}, critical ${counts.critical} (violated rules)`,
  });
  return results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.help}`);
}
