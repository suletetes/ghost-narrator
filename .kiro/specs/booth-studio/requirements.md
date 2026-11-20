# Requirements: Booth studio

**Version:** 0.1
**Status:** Pre-alpha. `apps/booth` holds a prototype (flat routes, browser-storage settings, browser speech in Listen mode). The `/app` routes and the rules here are Planned until their tasks are accepted (BS-T01 to BS-T17).
**Parent:** `.kiro/specs/ghost-narrator/requirements.md` defines every REQ id. This file selects the ids that the Next.js studio must satisfy and adds screen-level acceptance criteria. It does not define new ids.

## 1. Scope

Booth is the web studio: project list, upload, analysis progress, timeline, cue list, review gate, audit view, export, demo mode, and public pages (landing, about). It runs on Vercel and talks to AWS through API routes. Scheduling and lifecycle rules come from `core/` (see `projectionist-core`); Booth never re-implements them.

## 2. Requirements covered

| Area | REQ ids |
|---|---|
| Studio behavior | REQ-STU-001, REQ-STU-002, REQ-STU-003, REQ-STU-004, REQ-STU-005, REQ-STU-006, REQ-STU-007, REQ-STU-008, REQ-STU-013, REQ-STU-009, REQ-STU-010, REQ-STU-014, REQ-STU-015, REQ-STU-016, REQ-STU-011, REQ-STU-017, REQ-STU-012, REQ-STU-018, REQ-STU-019, REQ-STU-020, REQ-STU-021, REQ-STU-022 |
| Review gate | REQ-REV-002, REQ-REV-003, REQ-REV-010, REQ-REV-011, REQ-REV-004, REQ-REV-006, REQ-REV-007, REQ-REV-008, REQ-REV-012, REQ-REV-009, REQ-REV-013 |
| Ingest UI | REQ-ING-001, REQ-ING-007, REQ-ING-003, REQ-ING-004, REQ-ING-008, REQ-ING-005, REQ-ING-006 |
| Speech map UI | REQ-SPC-005, REQ-SPC-006 |
| Export UI | REQ-EXP-003, REQ-EXP-009, REQ-EXP-005, REQ-EXP-006, REQ-EXP-007 |
| Audit | REQ-AUD-001, REQ-AUD-004, REQ-AUD-005 |
| Accessibility | REQ-A11Y-001, REQ-A11Y-002, REQ-A11Y-003, REQ-A11Y-004, REQ-A11Y-005, REQ-A11Y-006, REQ-A11Y-010, REQ-A11Y-007, REQ-A11Y-008, REQ-A11Y-011, REQ-A11Y-012, REQ-A11Y-009 |
| Security | REQ-SEC-005, REQ-SEC-015, REQ-SEC-006, REQ-SEC-007, REQ-SEC-008, REQ-SEC-010, REQ-SEC-016 |
| Cost | REQ-CST-004, REQ-CST-005, REQ-CST-006 |
| Demo | REQ-DEM-001, REQ-DEM-002, REQ-DEM-007, REQ-DEM-003 |
| Claims | REQ-PRD-002, REQ-PRD-008, REQ-PRD-004, REQ-PRD-005 |
| Run control, server rules and accessibility rules | REQ-STU-023, REQ-STU-024, REQ-STU-025, REQ-STU-026, REQ-STU-027, REQ-A11Y-013, REQ-A11Y-014, REQ-A11Y-015, REQ-A11Y-016, REQ-A11Y-017, REQ-A11Y-018, REQ-SEC-022, REQ-SEC-023, REQ-SEC-024, REQ-SEC-025, REQ-SEC-026, REQ-REV-017, REQ-REV-018, REQ-EXP-010, REQ-EXP-011, REQ-AUD-006 |

## 3. Screens and acceptance criteria

| Route | Purpose | Acceptance criteria |
|---|---|---|
| `/` | Landing. States the product, the honest claim, the status (pre-alpha), the sourced facts. | AC-LAND-1: no unsourced statistic. AC-LAND-2: no WCAG conformance claim (REQ-PRD-002, REQ-PRD-008, REQ-PRD-005). |
| `/about` | Method, limits, what is Planned. | AC-ABOUT-1: every unbuilt feature is labeled Planned with a task id (REQ-PRD-006, REQ-PRD-009). |
| `/demo` | Pre-processed clip with real pipeline output. | AC-DEMO-1: works without sign-in and without any AWS call. AC-DEMO-2: changing a gap re-runs the scheduler in the browser (REQ-DEM-001, REQ-DEM-003). AC-DEMO-3: the judge removes or resizes one speech span with the speech editor (REQ-SPC-005, Assumption A-18). The scheduler re-runs in the browser and placement changes. Nothing is saved, and the demo owner task is BS-T13. |
| `/app` | Project list and upload. | AC-LIST-1: shows size and duration limits before upload (REQ-ING-003). AC-LIST-2: rejected files show the error code and a plain message (REQ-ING-004, REQ-ING-008). |
| `/app/[projectId]` | Studio: video, timeline, cue list, review panel. | AC-STU-1 to AC-STU-11 below. |
| `/app/[projectId]/export` | Export WebVTT, sidecar, optional audio mix. | AC-EXP-1: export is disabled with a reason while any approved cue is unplaced (REQ-EXP-003, REQ-EXP-009, REQ-REV-007). AC-EXP-2: playback page explains the H96 limit and offers a fallback (REQ-EXP-007). |
| `/app/[projectId]/audit` | Decision history. | AC-AUD-1: append-only list with actor, action, from, to, time (REQ-AUD-001). |

Studio criteria:

- AC-STU-1: The timeline shows speech spans, read-aloud blocks, placed cues and pauses on one axis with text labels, and an adjacent ordered list gives the same data (REQ-STU-002, REQ-A11Y-005).
- AC-STU-2: Each cue row shows status text, measured duration, placement window, and the reason when unplaced (REQ-STU-004, REQ-REV-006).
- AC-STU-3: Approve, reject, edit, extend and restore are available as buttons and by keyboard, and call the core lifecycle (REQ-STU-005, REQ-A11Y-001).
- AC-STU-4: After an edit, the schedule updates and the change is announced in a polite live region (REQ-STU-003, REQ-A11Y-007).
- AC-STU-5: Analysis progress lists the eight stages with their state and any error code (REQ-STU-006).
- AC-STU-6: A banner on the speech map explains that detection can miss quiet speech, with a control to correct spans (REQ-SPC-005, REQ-SPC-006).
- AC-STU-7: Listen mode starts each approved or extended cue's rendered audio at its scheduled start, shows its text as captions, and offers play, pause and skip by keyboard (REQ-STU-009, REQ-STU-010, REQ-STU-014, REQ-STU-015, REQ-STU-016, REQ-A11Y-009).
- AC-STU-8: Marking a cue for review in Listen mode writes an audit record and leaves the cue status unchanged (REQ-STU-011, REQ-STU-017).
- AC-STU-9: Saving voice or rate re-measures cues, re-runs the scheduler and announces the result politely (REQ-STU-012, REQ-STU-018, REQ-STU-019).
- AC-STU-10: Every data view shows loading, empty, error and partial states, following `ui.md` section 5 (REQ-STU-026).
- AC-STU-11: A second analysis start while a run is active returns `E_STATE_ILLEGAL_TRANSITION` and starts nothing. Deleting a project during a run is refused (REQ-STU-023, REQ-STU-024).

### 3.1 API surface added for these screens

The endpoints for project list, project delete, project settings, speech correction, per-cue audio URL, cue flag and audit read are listed in `design.md` section 6.1. Each satisfies the REQ ids named there.

## 4. Non-functional

- Every interactive control has an accessible name, visible focus and a target of at least 24 by 24 CSS pixels (REQ-A11Y-002).
- Status is never color only (REQ-A11Y-003). `prefers-reduced-motion` is honored (REQ-A11Y-004).
- Layouts reflow at 320 CSS pixels (REQ-A11Y-006, REQ-A11Y-010).
- UI copy contains no em dashes (REQ-STU-008, REQ-STU-013 and the writing-style steering).
- Security headers are set in `next.config` (REQ-SEC-008). Generation routes check the invite code or daily cap first (REQ-SEC-007).
- Design tokens and component rules follow `docs/adr/0009-visual-identity.md` and the `--gn-*` tokens in `tokens.css` at the repository root. Contrast, dialog focus, form errors and shortcut settings follow REQ-A11Y-013 to REQ-A11Y-018.
