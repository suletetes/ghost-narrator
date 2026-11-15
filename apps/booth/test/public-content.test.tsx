// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import AboutPage from "../app/about/page";
import HomePage from "../app/page";

// AC-LAND-1 and AC-LAND-2 (booth-studio requirements). Only the five sourced facts in
// requirements.md section 0.2 may appear as statistics or dates. The allowlist below holds those
// figures and nothing else. The illustration on the landing page also shows timecodes and step
// numbers. They are not statistics, so they are listed separately and named as such.

const SOURCED_FIGURES = [
  "2.2", // WHO: at least 2.2 billion people have a vision impairment (section 0.2, fact 1)
  "2026", // ADA Title II interim final rule, April 2026 (fact 2)
  "50,000", // ADA Title II threshold for state and local entities (fact 2)
  "2027-04-26", // ADA Title II compliance date, 50,000 or more (fact 2)
  "2028-04-26", // ADA Title II compliance date, smaller entities (fact 2)
  "2025-06-28", // European Accessibility Act applies since (fact 3)
  "1.2.5", // WCAG 1.2.5 Audio Description, level AA (fact 4)
  "1.2.7", // WCAG 1.2.7 Extended Audio Description, level AAA (fact 4)
  "2023", // W3C technique H96, last reviewed September 2023 (fact 5)
  "2026-11-15", // date on which the five sources were fetched and read (REQ-PRD-005)
];

const ILLUSTRATION_TOKENS = [
  "4.0", // starting value of the "Try the scheduler" speech slider, in seconds (not a statistic)
  "8.0", // where the scheduler places the cue at the widget starting values, in seconds (not a statistic)
  "11.0", // end of that placement, in seconds (not a statistic)
  "3.0", // starting length values of the same widget, in seconds (not a statistic)
  "1", // step numbers in "1 Draft" to "4 Export"
  "2",
  "3",
  "4",
];

const DESIGN_AND_CITATION_TOKENS = [
  "4.5:1", // WCAG contrast thresholds, checked by npm run ui:contrast (design targets)
  "3:1",
  "3.0:1",
  "2019/882", // Directive (EU) 2019/882, the European Accessibility Act citation
  "31", // Article 31 of that directive
];

const ALLOWED = new Set([
  ...SOURCED_FIGURES,
  ...ILLUSTRATION_TOKENS,
  ...DESIGN_AND_CITATION_TOKENS,
]);

/**
 * Numeric tokens in the visible text. A digit run inside an identifier is not a figure: one that
 * follows a letter, a digit or a hyphen (T-021, A-23, H96), or that a letter follows ((04d)). Each
 * text node is read on its own, so two
 * adjacent timecodes do not join into one token.
 */
function figuresIn(container: HTMLElement): string[] {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const parts: string[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    parts.push(node.textContent ?? "");
  }
  return parts.join(" ").match(/(?<![A-Za-z0-9-])\d+(?:[.,:/-]\d+)*(?![A-Za-z0-9])/g) ?? [];
}

afterEach(() => {
  cleanup();
});

describe("landing and about copy (AC-LAND-1, AC-LAND-2)", () => {
  it.each([
    ["landing page", HomePage],
    ["about page", AboutPage],
  ])("shows no figure outside the sourced facts on the %s", (_label, Page) => {
    const { container } = render(<Page />);
    const unexpected = figuresIn(container).filter((t) => !ALLOWED.has(t));
    expect(unexpected).toEqual([]);
  });

  it("reads the sourced figures from the rendered pages, so the check sees real copy", () => {
    const home = render(<HomePage />).container;
    const about = render(<AboutPage />).container;
    expect(figuresIn(home)).toEqual(expect.arrayContaining(["4.0", "1"]));
    expect(figuresIn(about)).toEqual(expect.arrayContaining(["2027-04-26", "2028-04-26"]));
  });
});
