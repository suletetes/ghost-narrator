# @ghost-narrator/core

Shared domain types for Ghost Narrator, plus the pure logic that sits on top of them.

Status: built in part. Types, lifecycle, authorization checks, gap derivation, the scheduler (algorithm 2, an exact dynamic program), pause placement, shot clustering, title-card timing, speech corrections, the export builder and the WebVTT codec exist. Property P4, REQ-SCH-011, passes as a normal test after the 2026-11-21 count-property amendment; the earlier per-cue wording and its counterexample are kept as regression evidence (see the table below and `docs/adr/0014-scheduler-algorithm.md`).

## What exists

- `src/index.ts`: domain types (`Cue`, `Schedule`, `Project`, `Decision` and the rest) and re-exports.
- `src/lifecycle.ts`: `transition`, `supersede`, `allowedActions`. Approving a draft, or reverting an extended cue, needs the hash the caller computed for the current text, voice and rate. Core compares the two strings and never hashes; `hashMeasurement` in `worker/src/measure/hash.ts` makes the hash. An extend transition takes an `extendFits` flag that the caller computes from the schedule.
- `src/authz.ts`: `verifyInvite`, `validateActorLabel`, `actorLabel`, `allowedRoutes`, `authorizeProject`, `authorizeFlag`.
- `src/gaps.ts`, `src/intervals.ts`: gap derivation from speech and read-aloud blocks.
- `src/scheduler.ts`: `schedule`, a pure scheduler. It places standard cues with algorithm 2, an exact dynamic program over every integer start (ADR 0014). Earliest fit is used only to give the reason an unplaced cue was not placed. Extended cues are handled by `src/pauses.ts`.
- `src/pauses.ts`: pause placement for extended cues. A pause that fails reports `pause-max` or `pause-budget`.
- `src/shots.ts`: `mergeCuts`, which merges clusters of close cuts (REQ-SHT-002).
- `src/titlecards.ts`: time needed to read a title card aloud, at the speaking rate.
- `src/speech.ts`: identified speech spans and the rules for speech corrections.
- `src/export.ts`: the export builder. Approved cues become timed WebVTT blocks. Extended cues become `NOTE` blocks and a sidecar.
- `src/webvtt/`: `serializeVtt`, `parseVtt`, `validateVtt`, and the `validate:vtt` command.

## Not built or not met

| Item | Status | Owner |
| --- | --- | --- |
| Property P4 (count property after the 2026-11-21 amendment) | Passes as a normal test under algorithm 2. The original per-cue wording fails and the speech-span set change is a hand-written regression case. Earlier failures and seeds are in `evidence/pbt/`; REQ-SCH-011 was amended to the count property. See `docs/adr/0014-scheduler-algorithm.md` | Closed by owner audit fix, PC-T05, decision D-005 |
| Algorithm 2 (exact dynamic program) | Built in `src/scheduler.ts` and used for placement. P4 passes as a normal property (row above) | ADR 0014, D-009 |
| Recorded property runs | `evidence/pbt/` holds 10,000-run logs for P1, P2 and P7 (`npm run test:props`). Gate G4 decision is owner work | PC-T13 |

## Commands

```
npm run typecheck -w @ghost-narrator/core
npm test -- core
npm run validate:vtt -- core/test/fixtures/valid.vtt
```

`validate:vtt` runs TypeScript with Node type stripping (`--experimental-strip-types`), so it needs Node 22.6 or newer. Files under `src/webvtt/` import with the `.ts` extension for that reason.

## Diagrams

The diagrams are SVG files in `docs/diagrams/svg/`. Each image links to its SVG for full resolution. Open the SVG in a browser and click a box, or focus it and press Enter, to highlight its connections.

### Scheduler

[![Scheduler: fit approved cues into gaps, or label a pause](../docs/diagrams/svg/05-scheduler.svg)](../docs/diagrams/svg/05-scheduler.svg)

[SVG](../docs/diagrams/svg/05-scheduler.svg)

The scheduler is deterministic code, and no model decides timing. Inputs are integer milliseconds: speech spans, read-aloud blocks, shots, approved and extended cues with measured durations, and the configuration (margin 250 ms, tolerance 2000 ms, pause maximum 8000 ms, pause budget 60000 ms).

A gap is time with no speech and no read-aloud block. Each cue keeps the margin on both sides, keeps shot order, and may shift within the tolerance. A cue that fits no gap is returned unplaced with its reason. An extended cue becomes a labeled pause, and only when the pause fits the maximum and the budget.

### Cue review lifecycle

[![Cue review lifecycle (human decisions only)](../docs/diagrams/svg/04-review-lifecycle.svg)](../docs/diagrams/svg/04-review-lifecycle.svg)

[SVG](../docs/diagrams/svg/04-review-lifecycle.svg)

This is the complete transition table from core/src/lifecycle.ts. Only a human can change a status. Any other actor gets an error and no side effect.

- draft: edit (stays draft), approve, reject.
- approved: edit (back to draft), extend (video pauses, only when the pause fits the maximum and the budget), reject.
- extended: approve, edit (back to draft), reject.
- rejected: restore (back to draft). Rejected cues stay in the record for audit.
- flag: writes an audit row and leaves the status unchanged, from any status.

