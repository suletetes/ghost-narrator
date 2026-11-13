# Tasks: Projectionist core

**Version:** 0.1
**Status:** Partly built. PC-T01 (types, Result, config, lint rule), PC-T03, PC-T07 and most of PC-T04, PC-T05 and PC-T14 exist in `core/`. P4 fails for the greedy scheduler (`evidence/pbt/`), so PC-T05 is not done. PC-T02 has the generators and P1 to P6, P8, P9 (schedule part); P10 is `it.todo`. PC-T06, PC-T08 to PC-T13 are not started. No recorded gate run exists.
**Parent plan:** `.kiro/specs/ghost-narrator/tasks.md` (umbrella task T-020 covers this list). REQ ids are defined in `.kiro/specs/ghost-narrator/requirements.md`.

Test-first order: write the arbitraries and property tests (PC-T02) before the scheduler (PC-T05), watch them fail, then implement.

Gate order: the 2026-11-13 gate (G4) needs a minimal scheduler and codec before the full library exists. PC-T14 is that slice. It depends only on PC-T01, so the gate never waits for a task that umbrella T-020 owns after the gate. PC-T02, PC-T04 and PC-T05 later finish what PC-T14 started (audit finding GAP-001, GAP-019).

Verification commands run from the repo root: `npm run typecheck`, `npm test`, `npm run style:check`.

## PC-T01 Config, Result and ErrorCode types

- **Depends on:** none
- **REQ:** REQ-SCH-014, REQ-REV-001, REQ-TIT-005
- **Files:** `core/src/config.ts`, `core/src/result.ts`, `core/src/index.ts` (additive exports), `eslint.config.mjs` (no-I/O rule for `core/src`)
- **Acceptance:** `SchedulerConfig` with defaults 250, 2000, 8000, 60000. `SchedulerInput` as the single argument type of `schedule` and `buildExport`. `Result<T>` and the `ErrorCode` union from umbrella design section 8. Optional `Cue.source`. Existing fields unchanged. Lint fails if `core/src` imports `node:*`, `react` or `@aws-sdk/*`.
- **Verify:** `npm run typecheck`, `npm run lint`

## PC-T14 Gate slice: minimal scheduler and WebVTT codec

- **Depends on:** PC-T01
- **REQ:** REQ-SCH-002, REQ-SCH-003, REQ-SCH-016, REQ-EXP-001, REQ-EXP-002
- **Files:** `core/test/arbitraries.ts`, `core/test/properties.test.ts`, `core/src/webvtt/serialize.ts`, `core/src/webvtt/parse.ts`, `core/src/scheduler.ts`, `core/package.json` (fast-check dev dependency)
- **Acceptance:** A minimal pure greedy earliest-fit scheduler and a WebVTT serializer and parser exist. P1, P2 and P7 are written first, fail first, then pass 10,000 runs each, and every approved cue is placed, unplaced with a reason, or in a labeled pause. P3 to P6 and P8 to P10 stay `it.todo` with the REQ id in a comment. Decision D-005 stays pending. PC-T02, PC-T04 and PC-T05 finish this slice; nothing here is thrown away.
- **Verify:** `npm test -- core/test/properties.test.ts`

## PC-T02 Arbitraries and property harness

- **Depends on:** PC-T01, PC-T14
- **REQ:** REQ-SCH-002, REQ-SCH-003, REQ-SCH-004, REQ-SCH-006, REQ-SCH-010, REQ-SCH-011, REQ-SCH-012, REQ-EXP-002, REQ-EXP-004, REQ-SCH-016
- **Files:** `core/test/arbitraries.ts`, `core/test/properties.test.ts`, `core/package.json` (fast-check dev dependency)
- **Acceptance:** Generators from design section 5 produce valid problems (sorted, non-overlapping, integer ms). `properties.test.ts` defines P1 to P10 with comments citing REQ ids. Tests run against the real functions once they exist; before that, they are marked `it.todo`, not faked. The property table in this spec and in the umbrella design are identical (diff check in review).
- **Verify:** `npm test -- core/test/properties.test.ts`

## PC-T03 Intervals and gap derivation

- **Depends on:** PC-T01
- **REQ:** REQ-SPC-003, REQ-SPC-004, REQ-TIT-003, REQ-SCH-002, REQ-SCH-014, REQ-SCH-016
- **Files:** `core/src/intervals.ts`, `core/src/gaps.ts`, `core/test/gaps.test.ts`
- **Acceptance:** AC-GAP-1 and AC-GAP-2 pass. Touching intervals do not overlap. Invalid input returns `E_VALIDATION`.
- **Verify:** `npm test -- core/test/gaps.test.ts`

## PC-T04 WebVTT serializer, parser and validator

- **Depends on:** PC-T01, PC-T14
- **REQ:** REQ-EXP-001, REQ-EXP-002, REQ-EXP-005, REQ-EXP-008, REQ-EXP-004, REQ-EXP-010
- **Files:** `core/src/webvtt/serialize.ts`, `core/src/webvtt/parse.ts`, `core/src/webvtt/validate.ts`, `core/src/webvtt/cli.ts`, `core/package.json` (script `validate:vtt`), root `package.json` (script `validate:vtt`), `core/test/webvtt.test.ts`
- **Acceptance:** AC-VTT-1 to AC-VTT-4. P7 passes 10,000 runs. `npm run validate:vtt -- <file>` exits 0 for a valid file and non-zero with a line number for an invalid one. This task is the owner named by the Planned `validate-vtt` hook: when it lands, update `.kiro/hooks/validate-vtt.kiro.hook` to call the script.
- **Verify:** `npm test -- core/test/webvtt.test.ts`, `npm run validate:vtt -- core/test/fixtures/valid.vtt`

## PC-T05 Scheduler

- **Depends on:** PC-T02, PC-T03, PC-T14
- **REQ:** REQ-SCH-001, REQ-SCH-003, REQ-SCH-004, REQ-SCH-005, REQ-SCH-006, REQ-SCH-007, REQ-SCH-010, REQ-SCH-011, REQ-SCH-012, REQ-SCH-013, REQ-SCH-014, REQ-SCH-002, REQ-SCH-015, REQ-SCH-016, REQ-SCH-018, REQ-SCH-019, REQ-SCH-022
- **Files:** `core/src/scheduler.ts`, `core/test/scheduler.test.ts`
- **Acceptance:** AC-SCH-1 to AC-SCH-4. P1, P2, P3, P5 and P8 pass. P4 is a stop condition: a P4 failure on algorithm 1 stops this task, and algorithm 2 waits for decision D-009 (Assumption A-01). P6 (pause budget) is owned by PC-T06, which builds pause placement; it cannot pass here. Record decision D-005 in `docs/adr/` with the P4 and P8 results that drove it. Any fast-check failure is recorded under `evidence/pbt/` with seed and shrunk case.
- **Verify:** `npm test -- core/test/scheduler.test.ts core/test/properties.test.ts`

## PC-T06 Pause placement

- **Depends on:** PC-T05
- **REQ:** REQ-SCH-008, REQ-SCH-009, REQ-SCH-017, REQ-SCH-018, REQ-SCH-020, REQ-SCH-021
- **Files:** `core/src/pauses.ts`, `core/test/pauses.test.ts`
- **Acceptance:** AC-SCH-5 and AC-SCH-6. P6 passes (moved here from PC-T05, which has no pause placement). A pause over the per-pause maximum produces `unplaced` with reason `pause-max`, and a pause over the remaining budget produces `pause-budget` (REQ-SCH-018). A pause with no point inside tolerance produces `outside-tolerance` (REQ-SCH-021).
- **Verify:** `npm test -- core/test/pauses.test.ts`

## PC-T07 Cue lifecycle

- **Depends on:** PC-T01
- **REQ:** REQ-REV-001, REQ-REV-002, REQ-REV-003, REQ-REV-004, REQ-REV-005, REQ-REV-009, REQ-AUD-001, REQ-AUD-002, REQ-TIT-005, REQ-REV-010, REQ-REV-011, REQ-REV-013, REQ-REV-014, REQ-REV-015, REQ-REV-016, REQ-REV-017, REQ-REV-018
- **Files:** `core/src/lifecycle.ts`, `core/src/index.ts` (additive `Decision` fields and `restore`), `core/test/lifecycle.test.ts`
- **Acceptance:** AC-LIFE-1 to AC-LIFE-6. Approve without `currentMeasureHash` returns `E_VALIDATION`. Approve with a hash that differs from `measuredHash` returns `E_MEASURE_STALE`. Both change nothing (AC-LIFE-4, REQ-REV-014). Approve in a shot that already holds another approved or extended cue returns `E_STATE_ILLEGAL_TRANSITION` (AC-LIFE-5, REQ-REV-018). An extend that leaves a pause unplaced returns `E_PAUSE_DOES_NOT_FIT` (AC-LIFE-6, REQ-REV-017). Supersession returns two decisions (REQ-REV-015). An exhaustive table test covers all 4 by 4 status pairs for human and system actors. Illegal transitions leave the input object unchanged.
- **Verify:** `npm test -- core/test/lifecycle.test.ts`

## PC-T08 Export builder

- **Depends on:** PC-T04, PC-T05, PC-T06
- **REQ:** REQ-EXP-001, REQ-EXP-003, REQ-EXP-004, REQ-EXP-005, REQ-REV-007, REQ-PRD-003, REQ-SCH-010, REQ-EXP-009, REQ-EXP-011
- **Files:** `core/src/export.ts`, `core/test/export.test.ts`
- **Acceptance:** AC-EXP-1, AC-EXP-2, AC-EXP-3, AC-VTT-4. P9 and P10 pass. Sidecar contains no draft or rejected id. With no approved or extended cue, export returns `E_VALIDATION` and writes nothing (REQ-EXP-001, Assumption A-09).
- **Verify:** `npm test -- core/test/export.test.ts core/test/properties.test.ts`

## PC-T09 Shot and title-card logic

- **Depends on:** PC-T01
- **REQ:** REQ-SHT-002, REQ-SHT-003, REQ-SHT-005, REQ-TIT-004, REQ-TIT-006, REQ-TIT-008, REQ-TIT-009, REQ-TIT-010
- **Files:** `core/src/shots.ts`, `core/src/titlecards.ts`, `core/test/shots.test.ts`, `core/test/titlecards.test.ts`
- **Acceptance:** AC-SHT-1, AC-TIT-1. Property: shots always cover `[0, duration)` without gap or overlap for any sorted cut list.
- **Verify:** `npm test -- core/test/shots.test.ts core/test/titlecards.test.ts`

## PC-T10 Worker ffmpeg wrappers

- **Depends on:** PC-T09
- **REQ:** REQ-ING-002, REQ-SHT-001, REQ-SHT-006, REQ-TIT-001, REQ-SPC-001, REQ-SPC-002, REQ-SEC-009, REQ-SHT-007, REQ-SPC-007
- **Files:** `worker/src/ffmpeg/{probe,scenes,black,silence}.ts`, `worker/test/*.test.ts`
- **Acceptance:** AC-WRK-1, AC-WRK-2. Stderr parsers are tested on small original text fixtures. Tests that need a real ffmpeg binary are skipped with a stated reason when it is missing, never faked.
- **Verify:** `npm test -- worker`

## PC-T11 Keyframes and worker handler

- **Depends on:** PC-T10
- **REQ:** REQ-SHT-004, REQ-ING-001, REQ-ING-003, REQ-ING-004, REQ-ING-007, REQ-ING-008
- **Files:** `worker/src/ffmpeg/keyframes.ts`, `worker/src/handler.ts`, `worker/Dockerfile`
- **Acceptance:** Handler runs stages in order, returns shots, read-aloud candidates, speech spans and keyframe keys, and maps failures to error codes. Dockerfile builds locally when Docker is available. No deployment.
- **Verify:** `npm run typecheck`, `npm test -- worker`, `docker build worker` when Docker exists

## PC-T12 Speech map corrections and VAD decision

- **Depends on:** PC-T10
- **REQ:** REQ-SPC-005, REQ-SPC-006, REQ-AUD-006
- **Files:** `core/src/speech.ts`, `docs/adr/` (decision D-006)
- **Acceptance:** Pure function applies human corrections (add, remove, resize span) with validation. Decision D-006 recorded after a comparison on at least two test clips. If no comparison is run, the decision stays "Decision pending".
- **Verify:** `npm test -- core/test/speech.test.ts`

## PC-T13 Property runs and evidence

- **Depends on:** PC-T05, PC-T08
- **REQ:** REQ-SCH-002, REQ-SCH-003, REQ-EXP-002, REQ-SCH-016
- **Files:** `evidence/pbt/` (seeds, counterexamples, run log), `package.json` (script `test:props`)
- **Acceptance:** P1, P2 and P7 run 10,000 times and pass. The run log records command, date, seed and commit hash. Nothing is written until the run happened.
- **Verify:** `npm run test:props`

## PC-T15 Authorization checks

- **Depends on:** PC-T01
- **REQ:** REQ-SEC-017, REQ-SEC-018, REQ-SEC-021, REQ-SEC-022, REQ-SEC-026
- **Files:** `core/src/authz.ts` (exists), `core/test/authz.test.ts` (exists)
- **Acceptance:** AC-AUTH-1. Pure functions only: session class to allowed routes, owner match, the `describer:` or `system` actor label format check, and a constant-time invite comparison written as an XOR loop over equal-length byte arrays. Core imports no `node:*` module (lint rule of PC-T01). Booth computes the SHA-256 session hash and owns the cookie.
- **Verify:** `npm test -- core/test/authz.test.ts`
