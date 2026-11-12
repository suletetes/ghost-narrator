# @ghost-narrator/core

Shared domain types for Ghost Narrator, plus the pure logic that will sit on top of them.

Status: pre-alpha. Types, lifecycle, authorization checks, gap derivation, a greedy scheduler and the WebVTT codec exist. The export builder is Planned.

## What exists

- `src/index.ts`: domain types (`Cue`, `Schedule`, `Project`, `Decision` and the rest) and re-exports.
- `src/lifecycle.ts`: `transition`, `supersede`, `measureHash`. Approving a draft needs a duration measured for the current text, voice and rate.
- `src/authz.ts`: `verifyInvite`, `actorLabel`, `authorizeProject`.
- `src/gaps.ts`, `src/intervals.ts`: gap derivation from speech and read-aloud blocks.
- `src/scheduler.ts`: `schedule`, a pure greedy earliest-fit scheduler with minimal pause placement.
- `src/webvtt/`: `serializeVtt`, `parseVtt`, `validateVtt`, and the `validate:vtt` command.

## Not built or not met

| Item | Status | Owner |
| --- | --- | --- |
| Property P4 (enlarging a gap never unplaces a cue) | Fails for the greedy scheduler. Recorded in `evidence/pbt/`, kept as `it.fails`. REQ-SCH-011 is not met | PC-T05, decision D-005 |
| Dynamic program scheduler | Not built. Its P4 behavior is unproven (D-009) | PC-T05 |
| Export builder, `NOTE` lines and sidecar for extended cues, P10 | Planned | PC-T08 |
| Pause placement beyond the minimal slice, `extend` guard in the lifecycle | Planned (the scheduler labels an over-budget pause `pause-budget`) | PC-T06 |
| Shot, title card and speech correction logic | Planned | PC-T09, PC-T12 |
| Property run log under `evidence/pbt/` for G4 | Not run as a recorded gate run | PC-T13 |

## Commands

```
npm run typecheck -w @ghost-narrator/core
npm test -- core
npm run validate:vtt -- core/test/fixtures/valid.vtt
```

`validate:vtt` runs TypeScript with Node type stripping (`--experimental-strip-types`), so it needs Node 22.6 or newer. Files under `src/webvtt/` import with the `.ts` extension for that reason.
