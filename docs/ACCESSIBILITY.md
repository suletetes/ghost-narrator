# Accessibility

A tool for audio description that cannot be used with a keyboard and screen reader fails its own purpose. The studio is built for describers, and describers include blind and low-vision professionals.

## What passes

| Check | Result |
|---|---|
| axe automated scan on all public routes | 0 violations (zero serious, zero critical) |
| WCAG 2.2 AA contrast, 68 design-token pairs | 0 failing |
| Keyboard navigation in Chromium, Firefox and WebKit | Verified on all public routes and the review workspace |
| Reflow at 320 CSS px | No horizontal overflow across all routes, three engines |
| Visible focus rings | On every interactive element |
| Text labels on every status | No status conveyed by color alone |
| Live region announcements | Polite region for draft arrivals and cue moves |

## What the product claims

The product supports a WCAG 1.2.5 (audio description, prerecorded) workflow. WCAG 1.2.5 is level AA. WCAG 1.2.7 (extended audio description) is level AAA, supported through labeled pauses. The project does not claim that any video, page or the studio itself conforms to WCAG (REQ-PRD-002). Every check result is recorded as a result, not as conformance.

## Commitments

| Area | Commitment | REQ |
|---|---|---|
| Keyboard | Every action: approve, reject, edit, extend, move playhead | REQ-A11Y-001 |
| Controls | Accessible name, visible focus, target at least 24 by 24 CSS px | REQ-A11Y-002 |
| Status | Text label for every status, never color alone | REQ-A11Y-003 |
| Motion | Respects `prefers-reduced-motion` throughout | REQ-A11Y-004 |
| Timeline | Text equivalent: ordered list of speech spans, read-aloud blocks and cues | REQ-A11Y-005 |
| Reflow | Usable at 320 CSS px and 200 percent zoom | REQ-A11Y-006 |
| Live updates | Polite live regions; focus is not moved automatically | REQ-A11Y-007 |
| Playback | Captions and transcript of the description track | REQ-A11Y-009 |

## Playback note

W3C technique H96 (advisory, September 2023) documents that browsers do not natively support `<track kind="descriptions">`. The studio provides its own description playback through per-cue Polly audio and an optional mixed audio export so a describer can hear the result without depending on the browser (REQ-EXP-007).

## Test results

| Check | Tool | Evidence |
|---|---|---|
| Contrast, both themes | `npm run ui:contrast` | 68 pairs, 0 failing. Design tokens |
| Automated rules | axe in Playwright (`apps/booth/e2e/`) | 0 violations on all public routes and mocked-API studio routes |
| Keyboard navigation | Playwright keyboard journeys | Command palette, review keys and player keys verified live in three engines |
| Reflow at 320 px | Playwright with viewport override | No overflow on any route, three engines |

Results are in `evidence/a11y/`.

## Description quality

The scheduler cannot judge whether a description is accurate or sufficient. Writing guidance for describers is in `.kiro/steering/description-guidelines.md`.
