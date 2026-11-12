# Testing

**Status:** Test tooling is in place. Tests that exist today cover the repository gates only. No scheduler tests exist because no scheduler exists.

## Commands

| Command | Purpose |
|---|---|
| `npm run typecheck` | Strict TypeScript across all workspaces |
| `npm test` | Vitest, single run |
| `npm run style:check` | Fails on em dashes, en dashes used as dashes, and banned filler phrases |
| `npm run kiro:check` | Fails if `.kiro` is missing or gitignored |
| `npm run spec:check` | Fails on duplicate or undefined REQ ids, requirements missing from the traceability table, weasel words and missing SHALL, SHOULD or MAY |
| `npm run lint` | ESLint |
| `npm run format:check` | Prettier check |
| `npm run test:props` | Planned: the ten property tests (task PC-T01 to PC-T09) |

## Layers

| Layer | Tool | Scope | Status |
|---|---|---|---|
| Unit | Vitest | core functions, codec, lifecycle | Planned (T-020) |
| Property | fast-check | ten properties P1 to P10 | Planned (T-020) |
| Interface | Vitest with fakes | `VisionDrafter`, `CueMeasurer`, `ProjectRepository` | Planned (T-021) |
| Worker | Vitest with ffmpeg on tiny generated clips | shots, speech map, title cards | Planned (T-021). Skipped with a stated reason when ffmpeg is missing |
| Component | Testing Library, axe | studio | Planned (T-022) |
| End to end | Playwright | keyboard flow, demo mode | Planned (T-022, T-032) |

## The ten properties

1. No two scheduled blocks (cue, speech, read-aloud) overlap.
2. Every standard cue lies fully inside a gap with at least the configured margin.
3. Cue order matches shot order.
4. Enlarging a gap never turns a placed cue into an unplaced one.
5. Scheduling twice gives the same result.
6. Total extended pause time stays under budget and each pause stays under its maximum.
7. WebVTT serialize then parse round-trips to millisecond precision.
8. Shortening a cue never makes a feasible schedule infeasible.
9. Rejected or draft cues never appear in the schedule or any export.
10. Exports contain exactly the approved cues.

Definitions and REQ ids: design.md section 7.

## Rules

- AWS is faked at the interface boundary, never inside the interface.
- No test is written to pass trivially. A skipped test states why.
- A property failure is recorded with its seed in `evidence/pbt/`, with the fix, only when it happened.
- Gate G4 needs P1, P2 and P7 at 10,000 runs each (`docs/GATE.md`).
- Do not lower a threshold to make a test pass.
