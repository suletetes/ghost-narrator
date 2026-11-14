# @ghost-narrator/core

Shared domain types for Ghost Narrator, plus the pure logic that sits on top of them.

Status: pre-alpha. Types, lifecycle, authorization checks, gap derivation, the greedy scheduler, pause placement, shot clustering, title-card timing, speech corrections, the export builder and the WebVTT codec exist. The greedy scheduler does not meet property P4 (see the table below).

## What exists

- `src/index.ts`: domain types (`Cue`, `Schedule`, `Project`, `Decision` and the rest) and re-exports.
- `src/lifecycle.ts`: `transition`, `supersede`, `measureHash`. Approving a draft needs a duration measured for the current text, voice and rate. An extend transition takes an `extendFits` flag that the caller computes from the schedule.
- `src/authz.ts`: `verifyInvite`, `actorLabel`, `authorizeProject`.
- `src/gaps.ts`, `src/intervals.ts`: gap derivation from speech and read-aloud blocks.
- `src/scheduler.ts`: `schedule`, a pure greedy earliest-fit scheduler. Extended cues are handled by `src/pauses.ts`.
- `src/pauses.ts`: pause placement for extended cues. A pause that fails reports `pause-max` or `pause-budget`.
- `src/shots.ts`: `mergeCuts`, which merges clusters of close cuts (REQ-SHT-002).
- `src/titlecards.ts`: time needed to read a title card aloud, at the speaking rate.
- `src/speech.ts`: identified speech spans and the rules for speech corrections.
- `src/export.ts`: the export builder. Approved cues become timed WebVTT blocks. Extended cues become `NOTE` blocks and a sidecar.
- `src/webvtt/`: `serializeVtt`, `parseVtt`, `validateVtt`, and the `validate:vtt` command.

## Not built or not met

| Item | Status | Owner |
| --- | --- | --- |
| Property P4 (enlarging a gap never unplaces a cue) | Fails for the greedy scheduler. Recorded in `evidence/pbt/`, kept as `it.fails`. REQ-SCH-011 is not met | PC-T05, decision D-005 |
| Dynamic program scheduler | Not built. Its P4 behavior is unproven (D-009) | PC-T05 |
| Recorded property runs | `evidence/pbt/` holds 10,000-run logs for P1, P2 and P7 (`npm run test:props`). Gate G4 decision is owner work | PC-T13 |

## Commands

```
npm run typecheck -w @ghost-narrator/core
npm test -- core
npm run validate:vtt -- core/test/fixtures/valid.vtt
```

`validate:vtt` runs TypeScript with Node type stripping (`--experimental-strip-types`), so it needs Node 22.6 or newer. Files under `src/webvtt/` import with the `.ts` extension for that reason.
