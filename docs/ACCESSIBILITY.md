# Accessibility

**Status:** Plan for the manual passes. The studio UI exists in `apps/booth`, and its automated checks run against a mocked API (`evidence/a11y/README.md`). This file states what the project commits to test and what it does not claim.

## What the project claims and does not claim

The product supports a WCAG 1.2.5 workflow. WCAG 1.2.5 (audio description, prerecorded) is level AA. WCAG 1.2.7 (extended audio description, prerecorded) is level AAA. The project makes no claim that any video, page or the studio itself conforms to WCAG (REQ-PRD-002). Results of checks are recorded as results, not as conformance.

## Why the studio itself must be accessible

Describers include blind and low-vision professionals. A tool for audio description that cannot be used with a keyboard and a screen reader would fail its own purpose. The cue list, not the waveform, is the primary editor.

## Commitments

| Area | Commitment | REQ |
|---|---|---|
| Keyboard | Every action, including approve, reject, edit, extend and moving the playhead | REQ-A11Y-001 |
| Controls | Accessible name, visible focus, target at least 24 by 24 CSS pixels | REQ-A11Y-002 |
| Status | Text label for every status, never color alone | REQ-A11Y-003 |
| Motion | Honor `prefers-reduced-motion` | REQ-A11Y-004 |
| Timeline | Text equivalent as an ordered list of speech, read-aloud blocks and cues | REQ-A11Y-005 |
| Reflow | Usable at 320 CSS pixels and at 200 percent zoom | REQ-A11Y-006 |
| Live updates | Polite live regions, focus not moved | REQ-A11Y-007 |
| Testing | axe plus a manual keyboard pass, results recorded | REQ-A11Y-008 |
| Playback | Captions and transcript of the descriptions | REQ-A11Y-009 |

## Playback note

W3C technique H96 (advisory, last reviewed September 2023) notes there is no native browser support for `<track kind="descriptions">`. The WebVTT export is valid for tools that read it. The studio provides its own playback so a describer can hear the result (REQ-EXP-007, task BS-T11).

## Test plan

| Check | Tool | Owner task | Status |
|---|---|---|---|
| Token contrast, both themes | `npm run ui:contrast` | ADR 0009 | Done (design tokens only, not computed styles in a running page) |
| Automated rules | axe in Playwright (`apps/booth/e2e/public.spec.ts`, `apps/booth/e2e/journeys.spec.ts`) | BS-T14 | Done for the public and mocked-API routes (`evidence/a11y/README.md`). A result, not a conformance claim |
| Keyboard-only pass | manual | T-032 | Partly done: command palette, review keys and player keys were driven in the live app (`evidence/gate/BROWSER-SWEEP.md`). Not a full manual pass |
| Screen reader pass | tool and version recorded | T-032 | Planned |
| Reflow and zoom | manual at 320 px and 200 percent | T-032 | Partly done: all public routes checked at 375 px in three engines with no horizontal overflow (`evidence/gate/BROWSER-SWEEP.md`). 200 percent zoom not tested |

Results go to `evidence/a11y/`. Gaps are listed, not hidden.

## Description quality

The scheduler cannot judge whether a description is good. Writing guidance for describers is in `.kiro/steering/description-guidelines.md`.
