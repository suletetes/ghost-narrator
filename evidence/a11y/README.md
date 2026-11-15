# Accessibility automated run (Booth, BS-T14)

This record follows REQ-A11Y-011. It is an automated run only. It makes no conformance claim (REQ-A11Y-008, REQ-A11Y-012).

- Tool: Playwright 1.65.0 (`@playwright/test`), `@axe-core/playwright` 4.14.0, `axe-core` 4.14.0, Chromium headless shell 158.0.8127.18.
- Date of run: 2026-11-14 (run start 10:17:58 UTC, `stats.startTime` in `playwright-results.json`). Run with `cd apps/booth && npx playwright test e2e` after `npm --workspace @ghost-narrator/booth run build` exited 0 on the same commit. The run exited 0.
- Code under test: commit b0c539d (`fix(booth): return the caller's failure code for a worker error the Booth does not define`). The run was made on that commit, and the tree was clean except for the evidence files.
- Reference tags: WCAG 2.2 AA (`wcag2a`, `wcag2aa`, `wcag22aa`). The reference is not a claim.
- Routes covered by axe: `/`, `/about`, `/demo`, `/states`, `/usher` (public routes), and `/app`, `/app/[projectId]`, `/app/[projectId]/export` (primary routes, with the `/api` responses mocked by the test).
- Violations by impact, counted per violated rule. The counts are the `axe` annotation of each axe test in `playwright-results.json`. The tests assert zero serious and zero critical violations. Violations with no impact value are not in these counts.

| Route | Minor | Moderate | Serious | Critical |
|---|---|---|---|---|
| `/` | 0 | 0 | 0 | 0 |
| `/about` | 0 | 0 | 0 | 0 |
| `/demo` | 0 | 0 | 0 | 0 |
| `/states` | 0 | 0 | 0 | 0 |
| `/usher` | 0 | 0 | 0 | 0 |
| `/app` | 0 | 0 | 0 | 0 |
| `/app/[projectId]` | 0 | 0 | 0 | 0 |
| `/app/[projectId]/export` | 0 | 0 | 0 | 0 |
- Reflow: 320 CSS pixels on `/about`, no horizontal overflow (`scrollWidth` minus `clientWidth` is 0 or less). Not checked on the app routes.
- Keyboard checks (automated): the demo reset takes focus and runs with Enter. In the review journey, the Approve button takes focus and runs with Enter. Neither check moves through the page with Tab, so they do not prove a keyboard-only pass of a full flow.
- Contrast: `npm run ui:contrast` exits 0 (REQ-A11Y-013). It checks the token pairs in `ghost-narrator-ui/tokens.css`, not rendered pages.
- Redirects: `/projects`, `/studio`, `/settings` and `/studio/audit` answer 308 to `/app`.
- Journeys (`apps/booth/e2e/journeys.spec.ts`): create, review, schedule, keyboard-only review and voice save, studio export link, and export. These are mocked-API UI contract checks. The browser runs the real UI, but every `/api` call and the upload are answered by the test (`page.route`), so no server, repository or upload runs. Server rules are tested by unit tests, not by these journeys.
- Result of the run: 20 passed, 0 failed, 0 flaky, 0 skipped (`expected` 20, `unexpected` 0 in `playwright-results.json`). The 20 include the keyboard-only journey and the studio export link journey.
- Output files: `playwright-results.json` (this folder, Playwright JSON report), `../booth-e2e/html/` (Playwright HTML report), and `../booth-e2e/run.log` (list reporter output).

## Manual checks

| Check | Status |
|---|---|
| Keyboard pass of the full primary journey (create, review, schedule, export) with Tab order | Not done. Owner item (T-032). |
| Screen reader pass | Not done. Owner item (T-032). |
| Human accessibility review | Not done. Owner item. |

## Not covered by this run

- The journeys do not run the server. They use mocked responses, so they are UI contract checks, not end-to-end proof. A run through the real server needs test-only switches (an in-memory upload store and a fake drafter). The owner has not approved them, so none was added. That run is blocked until the owner approves.
- The audit page is not browsed in the browser run.
- The 320 pixel reflow check covers `/about` only.
- Axe counts are per violated rule, not per DOM node.
