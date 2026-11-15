# Testing

**Status:** Test tooling is in place. Repository gate tests exist. Core tests exist for the scheduler and the WebVTT codec (`core/test/scheduler.test.ts`, `core/test/webvtt.test.ts`). The ten property tests are in `core/test/properties.test.ts`. P4 is an expected failure with a fixed seed.

## Commands

| Command | Purpose |
|---|---|
| `npm run typecheck` | Strict TypeScript across all workspaces |
| `npm test` | Vitest, single run |
| `npm run style:check` | Fails on em dashes, en dashes used as dashes, and banned filler phrases |
| `npm run kiro:check` | Fails if `.kiro` is missing or gitignored |
| `npm run spec:check` | Fails on duplicate or undefined REQ ids, requirements missing from the traceability table, weasel words and missing SHALL, SHOULD or MAY |
| `npm run links:check` | Fails on a relative Markdown link to a missing file or an anchor with no matching heading. External links are counted, not fetched |
| `npm run ui:contrast` | Computes WCAG contrast for every declared token pair in the dark and light themes. Text 4.5, boundaries, focus and graphics 3. Design tokens only, not the running page |
| `npm run lint` | ESLint |
| `npm run format:check` | Prettier check |
| `npm run test:props` | Runs P1, P2 and P7 at 10,000 runs each with seed 20261113 (`FC_NUM_RUNS` and `FC_SEED` are set in `scripts/run-props.mjs`). Gate G4 uses it |

## Layers

| Layer | Tool | Scope | Status |
|---|---|---|---|
| Unit | Vitest | core functions, codec, lifecycle | Built: `core/test/*.test.ts` |
| Property | fast-check | ten properties P1 to P10 | Built in `core/test/properties.test.ts`. P4 is an expected failure |
| Interface | Vitest with fakes | `VisionDrafter`, `CueMeasurer`, `ProjectRepository` | Built: `worker/test/` and `apps/booth/test/` |
| Worker | Vitest with ffmpeg on tiny generated clips | shots, speech map, title cards | Built: `worker/test/ffmpeg.binary.test.ts`. Skipped with a stated reason when ffmpeg or ffprobe is not on PATH |
| Component | Testing Library, axe | studio | Built: `apps/booth/test/*.test.tsx`. Axe checks run in `apps/booth/e2e` |
| End to end | Playwright | keyboard flow, demo mode | Built: 20 tests in `apps/booth/e2e` against a mocked API (`evidence/a11y/README.md`) |

## The ten properties

1. No two scheduled blocks overlap. (REQ-SCH-002, REQ-PRD-004)
2. Every standard cue lies fully inside a gap with at least the margin on both sides. (REQ-SCH-003, REQ-SCH-005)
3. Cue order matches shot order. (REQ-SCH-004)
4. Enlarging a gap never turns a placed cue into an unplaced one. (REQ-SCH-011)
5. Scheduling twice gives the same result. (REQ-SCH-006)
6. Total extended pause time stays under budget and each pause stays under its maximum. (REQ-SCH-008, REQ-SCH-009)
7. WebVTT serialize then parse round-trips to millisecond precision. (REQ-EXP-001, REQ-EXP-002, REQ-EXP-008)
8. Shortening a cue never makes a feasible schedule infeasible. (REQ-SCH-012)
9. Rejected or draft cues never appear in the schedule or in any export. (REQ-SCH-010, REQ-EXP-004, REQ-PRD-003)
10. Exports contain exactly the approved and extended cues. (REQ-EXP-001, REQ-EXP-003, REQ-REV-007)

Definitions and fast-check plans: umbrella design section 7, repeated verbatim in the `projectionist-core` design section 5. `npm run spec:check` fails if the copies drift.

## Rules

- AWS is faked at the interface boundary, never inside the interface.
- No test is written to pass trivially. A skipped test states why.
- A property failure is recorded with its seed in `evidence/pbt/`, with the fix, only when it happened.
- Gate G4 needs P1, P2 and P7 at 10,000 runs each (`docs/GATE.md`).
- Do not lower a threshold to make a test pass.
