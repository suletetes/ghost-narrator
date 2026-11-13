# Accessibility automated run (Booth, BS-T14)

This record follows REQ-A11Y-011. It is an automated run only. It makes no conformance claim (REQ-A11Y-008, REQ-A11Y-012).

- Tool: Playwright 1.65.0 (`@playwright/test`), `@axe-core/playwright` 4.14.0, `axe-core` 4.14.0, Chromium headless shell 158.0.8127.18.
- Date of run: 2026-11-13, on commit of this record's parent branch (see git log).
- Reference tags: WCAG 2.2 AA (`wcag2a`, `wcag2aa`, `wcag22aa`). The reference is not a claim.
- Routes covered by axe: `/`, `/about`, `/demo`, `/states`, `/usher`.
- Violations by impact on those routes after the fixes in this step: serious 0, critical 0.
- Other checks in the same run: 308 redirects for `/projects`, `/studio`, `/settings`, `/studio/audit`; 320 CSS pixel reflow on `/about` (no horizontal overflow); keyboard only reach and Enter on the demo reset.
- Journeys (apps/booth/e2e/journeys.spec.ts): create, review (keyboard only, Enter on the focused Approve), schedule (timeline cue and voice save announced), export (WebVTT link). The browser runs the real UI. The /api calls and the upload are answered by the test (page.route). Server rules are tested by unit tests, not by these journeys.
- Result of the run: 15 passed, 0 failed (`playwright-results.json` in this folder is the Playwright JSON report).

## Manual checks

| Check | Status |
|---|---|
| Keyboard pass of the full primary journey (create, review, schedule, export) | Not done. The journeys ran with mocked responses, and the review step used focus() then Enter, not Tab from the page start. A real keyboard pass is an owner item. |
| Screen reader pass | Not done. Owner item (T-032). |
| Human accessibility review | Not done. Owner item. |

## Not covered by this run

- The journeys do not run the server: they use mocked responses. A run through the real server needs test-only switches (not approved).
- The audit page is not browsed in the browser run.
