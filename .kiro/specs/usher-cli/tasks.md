# Tasks: Usher CLI, hook and Power

**Version:** 0.1
**Status:** Partly built. `apps/usher/src/alternative.ts` and `apps/usher/src/index.ts` exist as prototype files. Each task below is Planned until its acceptance is met.
**Parent plan:** `.kiro/specs/ghost-narrator/tasks.md` (umbrella task T-023 covers this list). REQ ids are defined in `.kiro/specs/ghost-narrator/requirements.md`.

## UC-T01 CLI scaffold

- **Depends on:** none
- **REQ:** REQ-USH-002, REQ-USH-004, REQ-USH-001, REQ-USH-008, REQ-USH-009
- **Files:** `apps/usher/package.json` (bin), `apps/usher/src/cli.ts`, `apps/usher/test/cli.test.ts`
- **Acceptance:** `usher lint` parses arguments, walks files, exits 2 on usage errors. No write path exists.
- **Verify:** `npm run typecheck`, `npm test -- apps/usher`

## UC-T02 HTML and JSX parsers

- **Depends on:** UC-T01
- **REQ:** REQ-USH-001, REQ-SEC-003, REQ-USH-002, REQ-SEC-013, REQ-USH-008
- **Files:** `apps/usher/src/parse/html.ts`, `apps/usher/src/parse/jsx.ts`, tests
- **Acceptance:** Positions are correct (1-based line and column). Spread and non-literal props yield "unknown". A file that fails to parse is skipped with a `parse-error` finding (AC-USH-12). No scanned code is executed.
- **Verify:** `npm test -- apps/usher/test/parse.test.ts`

## UC-T03 Lint rule: video without descriptions track

- **Depends on:** UC-T02
- **REQ:** REQ-USH-001, REQ-USH-002, REQ-USH-007, REQ-EXP-007, REQ-USH-008, REQ-USH-012
- **Files:** `apps/usher/src/rules/videoDescriptionTrack.ts`, `apps/usher/test/rule.test.ts`, root `package.json` (script `usher:lint`)
- **Acceptance:** AC-USH-1 to AC-USH-5, AC-USH-11. This task is the owner named by the Planned `video-without-descriptions-lint` hook.
- **Verify:** `npm test -- apps/usher/test/rule.test.ts`

## UC-T04 Reporter and exit codes

- **Depends on:** UC-T03
- **REQ:** REQ-USH-002, REQ-USH-003, REQ-USH-007, REQ-PRD-002, REQ-PRD-008, REQ-USH-008, REQ-USH-012
- **Files:** `apps/usher/src/report.ts`, tests
- **Acceptance:** AC-USH-6, AC-USH-7, AC-USH-9. A test fails if forbidden claim words appear in any output.
- **Verify:** `npm test -- apps/usher/test/report.test.ts`

## UC-T05 End-to-end fixtures

- **Depends on:** UC-T04
- **REQ:** REQ-USH-001, REQ-USH-004, REQ-USH-009
- **Files:** `apps/usher/test/fixtures/*`, `apps/usher/test/e2e.test.ts`
- **Acceptance:** AC-USH-8 (hash before and after). Fixtures are small and original. Suppression comment works.
- **Verify:** `npm test -- apps/usher/test/e2e.test.ts`

## UC-T06 Kiro hook wiring

- **Depends on:** UC-T03
- **REQ:** REQ-USH-005, REQ-USH-010
- **Files:** `.kiro/hooks/video-without-descriptions-lint.kiro.hook`
- **Acceptance:** Prompt calls the real CLI and reports its output. The word "Planned" is removed from the description in the same commit, and not before.
- **Verify:** JSON parses, `npm run kiro:check`, `npm run style:check`

## UC-T07 Kiro Power

- **Depends on:** UC-T04
- **REQ:** REQ-USH-006, REQ-USH-007, REQ-USH-011, REQ-USH-012
- **Files:** `apps/usher/power/POWER.md`, `apps/usher/power/steering/usage.md`
- **Acceptance:** Install, run, read output, and limits are documented. A clean run is described as a markup check only.
- **Verify:** `npm run style:check`

## UC-T08 Dogfood on this repo

- **Depends on:** UC-T05
- **REQ:** REQ-USH-001
- **Files:** `evidence/usher/`
- **Acceptance:** Run `usher lint` on `apps/booth` and `published/`. Record command, date, commit and output. Nothing is written until the run happened.
- **Verify:** `npm run usher:lint -- apps/booth`
