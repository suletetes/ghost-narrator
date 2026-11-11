# @ghost-narrator/core

Shared domain types for Ghost Narrator, plus the pure logic that will sit on top of them.

Status: pre-alpha. Only types exist today.

## What exists

- `src/index.ts`: `Gap`, `ReadAloud`, `SpeechSpan`, `Cue`, `CueStatus`, `PlacedCue`, `Pause`, `Schedule`, `Shot`, `Project`, `Decision`.

## Planned

| Item | Status | Owner |
| --- | --- | --- |
| Scheduler (placement, shift, shorten, extend) | Planned | `.kiro/specs/projectionist-core` |
| WebVTT serializer and parser (kind=descriptions) | Planned | `.kiro/specs/projectionist-core` |
| Cue lifecycle state machine (draft, approved, rejected, extended) | Planned | `.kiro/specs/projectionist-core` |
| Property tests with fast-check for the ten scheduler properties | Planned | `.kiro/specs/projectionist-core` |

## Commands

```
npm run typecheck -w @ghost-narrator/core
```
