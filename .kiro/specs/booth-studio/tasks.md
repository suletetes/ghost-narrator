# Tasks: Booth studio

**Version:** 0.1
**Status:** Partly built. `apps/booth` has a prototype: pages under the flat routes `/projects`, `/studio`, `/settings` and `/studio/listen`, source modules (`apps/booth/src/routes.ts`, `settings.ts`, `listen.ts`) and tests. The prototype stores settings and decisions in browser storage, and its Listen mode calls browser speech synthesis. Each task below is Planned until its acceptance is met. Tasks BS-T16 and BS-T17 replace the prototype parts.
**Parent plan:** `.kiro/specs/ghost-narrator/tasks.md` (umbrella task T-022 covers this list). REQ ids are defined in `.kiro/specs/ghost-narrator/requirements.md`.

UI tasks read `ghost-narrator-ui/ui.md` first (version 0.2, task T-019). Verification commands run from the repo root unless noted.

## BS-T01 App scaffold and tokens

- **Depends on:** T-019
- **REQ:** REQ-STU-008, REQ-A11Y-002, REQ-A11Y-004, REQ-A11Y-006, REQ-A11Y-010, REQ-STU-013, REQ-A11Y-013
- **Files:** `apps/booth/{package.json,next.config.ts,app/layout.tsx,app/globals.css,components/ui/Button.tsx,components/ui/Dialog.tsx}` (plain CSS and `--gn-*` tokens, ADR 0013)
- **Acceptance:** Next.js 16 app builds. Tokens in CSS. Skip link, landmarks, reduced-motion rule. No em dashes in copy.
- **Verify:** `npm run typecheck`, `npm --workspace @ghost-narrator/booth run build`, `npm run style:check`

## BS-T02 Security headers and API helpers

- **Depends on:** BS-T01
- **REQ:** REQ-SEC-005, REQ-SEC-008, REQ-ING-006, REQ-SEC-003, REQ-SEC-004, REQ-SEC-013, REQ-SEC-014, REQ-SEC-015, REQ-SEC-023, REQ-SEC-024
- **Files:** `apps/booth/next.config.ts`, `apps/booth/lib/http.ts`, `apps/booth/test/http.test.ts`
- **Acceptance:** Headers set in config. Error helper returns code, safe message, correlation id. Tests cover bounds and error shape.
- **Verify:** `npm test -- apps/booth/test/http.test.ts`

## BS-T03 Repository layer

- **Depends on:** BS-T01, PC-T07, PC-T15
- **REQ:** REQ-AUD-001, REQ-AUD-002, REQ-SEC-010, REQ-SEC-016, REQ-SEC-017, REQ-SEC-018, REQ-SEC-019, REQ-SEC-020, REQ-SEC-021, REQ-SEC-022, REQ-SEC-025
- **Files:** `apps/booth/lib/repository/{types,memory,dynamo}.ts`, `apps/booth/lib/session.ts`, tests
- **Acceptance:** `MemoryRepository` and `DynamoRepository` pass the same contract test. `appendDecision` has no update or delete path. Deleting a project removes its cues, audit records and audio (REQ-SEC-010). A test shows that no other route updates or deletes an audit record (REQ-AUD-002). Every project has an owner session. A test shows that a client-supplied actor is ignored and that the stored actor comes from the session.
- **Verify:** `npm test -- apps/booth/test/repository.test.ts`

## BS-T04 Generation gate

- **Depends on:** BS-T02
- **REQ:** REQ-SEC-007, REQ-CST-005, REQ-SEC-026
- **Files:** `apps/booth/lib/gate.ts`, tests
- **Acceptance:** Missing or wrong invite code returns `E_AUTH_INVITE`. Over the daily cap returns `E_CAP_EXCEEDED`. Both happen before any paid call (verified with a spy on the drafter).
- **Verify:** `npm test -- apps/booth/test/gate.test.ts`

## BS-T05 Project list and upload

- **Depends on:** BS-T03, BS-T04
- **REQ:** REQ-ING-001, REQ-ING-003, REQ-ING-004, REQ-SEC-006, REQ-SEC-010, REQ-STU-001, REQ-STU-005, REQ-ING-007, REQ-ING-008, REQ-SEC-016, REQ-SEC-017, REQ-SEC-018, REQ-SEC-019, REQ-SEC-020, REQ-SEC-021, REQ-SEC-022, REQ-STU-020, REQ-STU-024
- **Files:** `apps/booth/app/app/page.tsx`, `apps/booth/app/api/projects/**` (list, create, delete)
- **Acceptance:** AC-LIST-1, AC-LIST-2. Presigned URL has expiry, key and size limits. `DELETE /api/projects/[id]` removes video, frames, audio, exports and records. Ownership tests: a second session gets `E_NOT_FOUND` on read, transition, export and delete of the first session's project, and published and demo projects cannot be deleted.
- **Verify:** `npm test -- apps/booth/test/projects.test.ts`

## BS-T06 Analysis progress

- **Depends on:** BS-T05, PC-T11
- **REQ:** REQ-STU-006, REQ-A11Y-007, REQ-STU-023, REQ-STU-024, REQ-STU-025, REQ-STU-026
- **Files:** `apps/booth/components/progress/StageList.tsx`, `apps/booth/app/api/projects/[id]/analyze/route.ts`
- **Acceptance:** AC-STU-5 and AC-STU-11. Stage changes are announced politely without focus change. A second analyze start while a run is active returns `E_STATE_ILLEGAL_TRANSITION` and starts nothing. A delete during a run is refused (REQ-STU-024). A cancel keeps the finished stage output and marks the running stage `cancelled`, and a retry resumes from the first stage that is `failed` or `cancelled` (design section 10.1).
- **Verify:** `npm test -- apps/booth/test/progress.test.tsx`

## BS-T07 Timeline and text equivalent

- **Depends on:** BS-T01, PC-T03
- **REQ:** REQ-STU-002, REQ-A11Y-001, REQ-A11Y-003, REQ-A11Y-005, REQ-A11Y-002, REQ-STU-004, REQ-STU-021, REQ-STU-022
- **Files:** `apps/booth/components/timeline/*`, tests
- **Acceptance:** AC-STU-1. Keyboard navigation per design section 4. Labels are text, not color only.
- **Verify:** `npm test -- apps/booth/test/timeline.test.tsx`

## BS-T08 Cue list and review panel

- **Depends on:** BS-T07, PC-T07
- **REQ:** REQ-STU-004, REQ-STU-005, REQ-REV-002, REQ-REV-003, REQ-REV-004, REQ-REV-006, REQ-REV-009, REQ-STU-012, REQ-REV-001, REQ-REV-005, REQ-REV-008, REQ-STU-001, REQ-STU-002, REQ-REV-010, REQ-REV-011, REQ-REV-012, REQ-REV-013, REQ-STU-018, REQ-STU-019, REQ-STU-020, REQ-REV-014, REQ-REV-015, REQ-REV-016, REQ-REV-017, REQ-REV-018, REQ-STU-026, REQ-STU-027, REQ-A11Y-014, REQ-A11Y-015, REQ-A11Y-016
- **Files:** `apps/booth/components/cues/*`, `apps/booth/components/settings/*`, `apps/booth/app/api/projects/[id]/route.ts` (PATCH settings), `apps/booth/app/api/projects/[id]/cues/[cueId]/transition/route.ts`, and the transition code moved from `worker/src/transition.ts` (decision D-015)
- **Acceptance:** AC-STU-2, AC-STU-3, AC-STU-9, AC-STU-10. Disallowed actions are not rendered. An illegal API transition returns 409 with `E_STATE_ILLEGAL_TRANSITION`. A stale hash returns 409 `E_MEASURE_STALE`, an extend that does not fit returns 409 `E_PAUSE_DOES_NOT_FIT`, and a stale version returns 409 `E_VERSION_CONFLICT`. Each has a test.
- **Verify:** `npm test -- apps/booth/test/cues.test.tsx apps/booth/test/transition.test.ts`

## BS-T09 Live scheduling

- **Depends on:** BS-T08, PC-T05, PC-T06
- **REQ:** REQ-STU-003, REQ-SPC-005, REQ-SPC-006, REQ-A11Y-007, REQ-CRT-001, REQ-CRT-002, REQ-CRT-003, REQ-SCH-007, REQ-SCH-013, REQ-STU-009, REQ-STU-010, REQ-CRT-005, REQ-CRT-006, REQ-SCH-018, REQ-STU-014, REQ-STU-015, REQ-STU-016, REQ-AUD-006, REQ-CRT-007
- **Files:** `apps/booth/lib/useSchedule.ts`, `apps/booth/app/api/projects/[id]/schedule/route.ts`, `apps/booth/app/api/projects/[id]/speech/route.ts`
- **Acceptance:** AC-STU-4, AC-STU-6. Client and server results match for the same input. Measured time to reschedule 200 cues is recorded in `evidence/` only after it is measured.
- **Verify:** `npm test -- apps/booth/test/schedule.test.ts`

## BS-T10 Extended cue playback decision

- **Depends on:** BS-T09
- **REQ:** REQ-EXP-005
- **Files:** `docs/adr/` (decision D-004), `apps/booth/components/player/*`
- **Acceptance:** Decision D-004 recorded. The Booth player's behavior for `extended` cues matches REQ-STU-014. The sidecar format of umbrella design section 3.1 is documented in `docs/adr/` with the decision.
- **Verify:** `npm test -- apps/booth/test/player.test.tsx`

## BS-T11 Export page and playback fallback

- **Depends on:** BS-T10, PC-T08, T-021 (renders the per-cue audio)
- **REQ:** REQ-EXP-003, REQ-EXP-006, REQ-EXP-007, REQ-A11Y-009, REQ-STU-009, REQ-STU-010, REQ-STU-011, REQ-REV-007, REQ-EXP-009, REQ-STU-014, REQ-STU-015, REQ-STU-016, REQ-STU-017, REQ-EXP-011, REQ-SEC-007, REQ-SEC-021
- **Files:** `apps/booth/app/app/[projectId]/export/page.tsx`, `apps/booth/app/api/projects/[id]/export/route.ts`, `apps/booth/app/api/projects/[id]/cues/[cueId]/audio/route.ts`, `apps/booth/app/api/projects/[id]/cues/[cueId]/flag/route.ts`, `apps/booth/components/listen/*`
- **Acceptance:** AC-EXP-1, AC-EXP-2, AC-STU-7, AC-STU-8. Audio mix uses Polly Neural and stays inside cue windows.
- **Verify:** `npm test -- apps/booth/test/export.test.ts`

## BS-T12 Audit view

- **Depends on:** BS-T03
- **REQ:** REQ-AUD-001, REQ-AUD-004, REQ-AUD-002, REQ-AUD-005
- **Files:** `apps/booth/app/app/[projectId]/audit/page.tsx`, `apps/booth/app/api/projects/[id]/audit/route.ts`
- **Acceptance:** AC-AUD-1. Export is redacted.
- **Verify:** `npm test -- apps/booth/test/audit.test.tsx`

## BS-T13 Demo mode

- **Depends on:** BS-T09, T-026
- **REQ:** REQ-DEM-001, REQ-DEM-002, REQ-DEM-003, REQ-CST-004, REQ-ING-005, REQ-DEM-007
- **Files:** `apps/booth/app/demo/page.tsx`, `apps/booth/demo-data/*`
- **Acceptance:** AC-DEMO-1, AC-DEMO-2, AC-DEMO-3. Bundle comes from a real run and records the commit hash and date. Sample content is labeled. AC-DEMO-3: the judge edits one speech span in memory with the speech editor, the scheduler re-runs in the browser, and nothing is saved (REQ-DEM-003, Assumption A-18).
- **Verify:** `npm test -- apps/booth/test/demo.test.tsx`

## BS-T14 Accessibility and end-to-end tests

- **Depends on:** BS-T08, BS-T11
- **REQ:** REQ-A11Y-001, REQ-A11Y-002, REQ-A11Y-006, REQ-A11Y-008, REQ-A11Y-003, REQ-A11Y-004, REQ-A11Y-010, REQ-A11Y-011, REQ-A11Y-012, REQ-A11Y-017, REQ-A11Y-018
- **Files:** `apps/booth/e2e/*.spec.ts`, `playwright.config.ts`, `evidence/a11y/`
- **Acceptance:** axe shows no serious or critical violations on primary routes, using WCAG 2.2 AA as the reference (REQ-A11Y-018). Keyboard-only flow passes. 320 pixel reflow checked. Contrast check passes (`npm run ui:contrast`, REQ-A11Y-013). Results recorded in `evidence/a11y/` in the format of REQ-A11Y-011, with no conformance claim.
- **Verify:** `npx playwright test`

## BS-T15 Landing and about pages

- **Depends on:** BS-T01
- **REQ:** REQ-PRD-002, REQ-PRD-004, REQ-PRD-005, REQ-PRD-006, REQ-CST-006, REQ-STU-007, REQ-PRD-008, REQ-PRD-009
- **Files:** `apps/booth/app/page.tsx`, `apps/booth/app/about/page.tsx`
- **Acceptance:** AC-LAND-1, AC-LAND-2, AC-ABOUT-1. Only the five sourced facts from the requirements appear as statistics or dates.
- **Verify:** `npm run style:check`, review against requirements section 0.2

## BS-T16 Route contract migration

- **Depends on:** BS-T05
- **REQ:** REQ-STU-001
- **Files:** `apps/booth/app/app/**` (new routes), `apps/booth/app/projects/**`, `apps/booth/app/studio/**` and `apps/booth/app/settings/**` (prototype, removed after the redirect)
- **Acceptance:** The `/app` routes of booth-studio requirements section 3 serve the project list, the studio and the export page (decision D-016). The flat prototype routes redirect with status 308 and are then removed. No link or Stitch screen map points to a flat route.
- **Verify:** `npm test -- apps/booth/test/routes.test.ts`

## BS-T17 Server-side settings and decisions

- **Depends on:** BS-T03, BS-T08
- **REQ:** REQ-STU-012, REQ-STU-018, REQ-STU-019, REQ-AUD-001
- **Files:** `apps/booth/lib/settings.ts` (new, replaces the browser-storage prototype in `apps/booth/src/settings.ts`), `apps/booth/app/api/projects/[id]/route.ts`, `apps/booth/lib/repository/*.ts`
- **Acceptance:** Voice, speaking rate and cast are stored on the project record on the server (REQ-STU-012). The browser-storage prototype is deleted. The audit view reads decisions only from the repository, and nothing in the browser stores a decision.
- **Verify:** `npm test -- apps/booth/test/settings.test.tsx`
