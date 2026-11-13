# Design: Projectionist core

**Version:** 0.1
**Status:** Pre-alpha. Partly built; see `tasks.md` for what exists.
**Parent design:** `.kiro/specs/ghost-narrator/design.md`. Contracts in umbrella section 3, state machine in section 5, scheduler policy in section 6. This file adds module layout, function signatures and the property test plan.

## 1. Module layout (planned)

```text
core/
  src/
    index.ts            existing: types only
    config.ts           SchedulerConfig, defaults
    result.ts           Result<T>, ErrorCode
    intervals.ts        merge, complement, overlap, contains
    gaps.ts             deriveGaps
    scheduler.ts        schedule
    pauses.ts           placePauses
    lifecycle.ts        transition
    webvtt/
      serialize.ts      serializeVtt
      parse.ts          parseVtt
      validate.ts       validateVtt
      cli.ts            validate:vtt entry
    authz.ts            session class, owner match, invite comparison (existing; decision D-014)
    export.ts           buildExport
    shots.ts            mergeCuts, buildShots
    titlecards.ts       readingTimeMs, flagCard
  test/
    arbitraries.ts      shared fast-check generators
    properties.test.ts  P1 to P10
    *.test.ts           example-based tests
worker/
  src/ffmpeg/           probe, scenes, blackdetect, silencedetect, keyframes
```

## 2. Function signatures (planned)

```ts
deriveGaps(durationMs: Millis, speech: SpeechSpan[], readAloud: ReadAloud[]): Result<Gap[]>

schedule(input: SchedulerInput): Result<Schedule>

// approve requires currentMeasureHash: missing gives E_VALIDATION, a mismatch gives E_MEASURE_STALE
transition(cue: Cue, action: DecisionAction | "restore", actor: "human" | "system", options: { decisionId: string; at: string; newText?: string; note?: string; currentMeasureHash?: string; actorLabel?: string }): Result<{ cue: Cue; decision: Decision }>

supersede(draft: Cue, replaced: Cue, actor: "human" | "system", options: TransitionOptions & { supersededDecisionId: string }): Result<{ cue: Cue; replaced: Cue; decisions: [Decision, Decision] }>

serializeVtt(placed: PlacedCue[], pauses: Pause[], cues: Cue[]): string
parseVtt(text: string): Result<Array<{ start: Millis; end: Millis; text: string }>>
validateVtt(text: string): Result<{ cueCount: number }>
normalizeCueText(text: string): string

buildExport(input: SchedulerInput & { schedule: Schedule }): Result<{ vtt: string; sidecar: ExtendedSidecar }>

mergeCuts(cutsMs: Millis[], windowMs: Millis): Millis[]
buildShots(cutsMs: Millis[], durationMs: Millis): Shot[]
readingTimeMs(text: string, wordsPerMinute: number): Millis
```

All functions are pure. `Result<T>` is `{ ok: true; value: T } | { ok: false; error: { code: ErrorCode; message: string } }`.

The hash is `hashMeasurement`, SHA-256 in lowercase hex over the UTF-8 string `v1|<voiceId>|<speakingRate formatted with exactly 3 decimals>|<normalizeCueText(text)>`. The fields keep this order, and `|` never appears inside a voice id. The hash is not a core function. It lives in `worker/src/measure/hash.ts`, which the Worker stage 7 and the Booth both import, because hashing needs `node:crypto` and `core/src` may not import it (lint rule of PC-T01). Core receives the hash as a string and checks only that it is present and equal to the stored one. The current `measureHash` in `core/src/lifecycle.ts` is a non-cryptographic placeholder with a different input, and it is not the function defined here. PC-T07 removes it from core, and BS-T08 switches its callers to `hashMeasurement`. Pre-alpha measurements made with the placeholder are re-measured, not migrated. `mergeCuts` keeps the first cut of each cluster (REQ-SHT-002).

## 3. Interval model

All intervals are half-open `[start, end)` in integer milliseconds. Two intervals overlap when `a.start < b.end && b.start < a.end`. Touching intervals do not overlap. `intervals.ts` provides `mergeIntervals`, `complement(durationMs, intervals)`, `overlaps` and `containsWithMargin(gap, start, end, margin)`.

## 4. Scheduler detail

The scheduler follows umbrella section 6. This section records what a reviewer should check.

1. Validation runs first and rejects non-integer, negative or reversed values, and speech spans that are unsorted or overlapping.
2. The candidate window for a cue is `[anchor - tolerance, anchor + tolerance]` for its start.
3. A cue fits gap `g` at start `s` when `g.start + margin <= s` and `s + duration <= g.end - margin`.
4. The cursor `prevEnd + margin` prevents two cues from touching without a margin.
5. Candidate algorithm 1 (greedy nearest-fit) places each cue, in shot order, at the valid `s` nearest its anchor, the earlier start on a tie (REQ-SCH-005).
6. Candidate algorithm 2 (dynamic program) chooses, over cues in shot order, a set of starts that maximizes the number of placed cues, breaking ties by smallest total displacement, where a cue displacement is the distance from its start to its anchor (REQ-SCH-005), and then by earliest starts. It is still deterministic.
7. If P4 fails on algorithm 1, PC-T05 stops. Algorithm 2 is built only after the owner decides D-009 (Assumption A-01), and only with a tie-break that keeps P4 true. Decision D-005, task PC-T05.
8. Monotonicity of algorithm 2 is not proven. Enlarging a gap keeps every earlier feasible set feasible, so the maximum count of placed cues cannot fall. That argument gives a count property, not P4 as written, because several sets can share the maximum count and the tie-breaks may pick a different set after a gap grows. Assumption A-01: REQ-SCH-011 and P4 stay as written. Algorithm 2 ships only with a tie-break that keeps P4 true, and PC-T05 stops at a P4 failure until then. Owner decision needed: confirm that REQ-SCH-011 is not restated as a count property, and decide D-009 before PC-T05 ships algorithm 2. Until then algorithm 2 is not claimed to satisfy P4. A hand written regression case where a gap grows and the placed set changes is added when algorithm 2 is built, and not before, because an example that was not run would be an unverified claim.

Complexity target: 200 cues and 400 gaps schedule in well under 100 ms in Node on a laptop-class machine. Nothing is claimed until measured (REQ-STU-003 needs a result within 2 seconds in the studio including network).

## 5. The ten properties

All ten properties are tested with fast-check against the pure scheduler, WebVTT codec and lifecycle functions in `core/`. Times are integer milliseconds. A "block" is a speech span, a read-aloud block or a placed cue, as a half-open interval `[start, end)`. A "standard cue" is a placed cue whose status is `approved`.

Shared generators (planned in `core/test/arbitraries.ts`, task PC-T02):

- `arbConfig`: margin 0 to 500, tolerance 0 to 4000, pause max 1000 to 8000, pause budget 0 to 60000.
- `arbSpeech`: sorted, non-overlapping spans inside `[0, duration]`.
- `arbReadAloud`: sorted, non-overlapping blocks that do not overlap speech.
- `arbCues`: 0 to 40 cues, one per shot in shot order, duration 300 to 9000, anchor inside the shot, status drawn from all four values.
- `arbProblem`: the tuple of the above plus duration 10000 to 300000.

| # | Property | REQ ids | Fast-check plan |
|---|---|---|---|
| P1 | No two scheduled blocks overlap. | REQ-SCH-002, REQ-PRD-004 | For any `arbProblem`, collect speech, read-aloud and placed cues, sort by start, assert each `end <= next.start`. A title-card cue placed at its own read-aloud block (REQ-TIT-005, only if Assumption A-03 is confirmed) is one block and is counted once. Runs: 10000 (gate G4). |
| P2 | Every standard cue lies fully inside a gap with at least the margin on both sides. | REQ-SCH-003, REQ-SCH-005 | For each placed cue assert there is a derived gap `g` with `g.start + margin <= start` and `end <= g.end - margin`. Also assert `abs(start - anchor) <= tolerance`. A title-card cue (REQ-TIT-005) is exempt from the gap check and is covered by P1 only. Runs: 10000 (gate G4). |
| P3 | Cue order matches shot order. | REQ-SCH-004 | Map each placed cue to its shot index, sort by index, assert starts are non-decreasing. Runs: 1000. |
| P4 | Enlarging a gap never reduces the number of placed cues. | REQ-SCH-022 | Schedule, then shrink or remove one speech span or read-aloud block (which enlarges adjacent gaps), schedule again, assert the number of placed cues after is at least the number before. Positions may change. Runs: 1000. |
| P5 | Scheduling twice gives the same result. | REQ-SCH-006 | Assert `schedule(p)` deep-equals `schedule(p)`, and equals `schedule(p')` where `p'` has the cue array shuffled. Runs: 1000. |
| P6 | Total extended pause time stays under budget and each pause stays under its maximum. | REQ-SCH-008, REQ-SCH-009 | Assert `sum(pause.duration) <= budget`, each `pause.duration <= pauseMax`, no pause `at` lies strictly inside a speech span or read-aloud block, and no pause `at` lies inside a placed cue or within its margin (REQ-SCH-020). Runs: 1000. |
| P7 | WebVTT serialize then parse round-trips to millisecond precision. | REQ-EXP-001, REQ-EXP-002, REQ-EXP-008 | Generate cues with arbitrary text, including `&`, `<`, `-->` and newlines. Assert `parse(serialize(cues))` equals `cues` after `normalizeCueText`, with identical start and end. Runs: 10000 (gate G4). |
| P8 | Shortening a cue never makes a feasible schedule infeasible. | REQ-SCH-012 | Keep problems whose `unplaced` is empty (use `fc.pre`), shorten one cue to a duration in `[1, old]`, assert `unplaced` is still empty. Runs: 1000. |
| P9 | Rejected or draft cues never appear in the schedule or in any export. | REQ-SCH-010, REQ-EXP-004, REQ-PRD-003 | Assign random statuses. Assert no draft or rejected id appears in `placed`, `unplaced`, `pauses`, the WebVTT text, or the sidecar JSON. Runs: 1000. |
| P10 | Exports contain exactly the approved and extended cues. | REQ-EXP-001, REQ-EXP-003, REQ-REV-007 | For feasible schedules assert that the ids of the timed cue blocks equal the approved ids, and that the ids in the NOTE blocks and in the sidecar `pauses` equal the extended ids. The NOTE block first line carries the cue id (section 6). For infeasible schedules assert export returns `E_EXPORT_BLOCKED`. Runs: 1000. |

Gate G4 requires P1, P2 and P7 to pass 10,000 runs each, and every approved cue to be either placed or labeled (in `unplaced` with a reason or in `pauses`). See `docs/GATE.md`.

Seed policy: when fast-check reports a failure, record the seed, path and shrunk counterexample under `evidence/pbt/`, fix the code, not the property, and keep the counterexample as an example-based regression test. No result is recorded here until it has been run.

Known risk: a greedy nearest-fit placement may violate P4 or P8, because an early choice can block a later cue. If P4 fails on algorithm 1, PC-T05 stops. Algorithm 2 (an order-preserving dynamic program over gaps, pure and deterministic) is built only after the owner decides D-009 (Assumption A-01), and only with a tie-break that keeps P4 true. This is why the properties are written before the algorithm is final. Owner: PC-T05.

### 5.1 Why these ten

P1 to P3 and P6 state the honest claim in the umbrella design section 1. P4 and P8 are monotonicity checks that catch scheduler algorithms which look correct on examples but behave badly when conditions improve. P5 makes the scheduler safe to re-run on every edit. P7, P9 and P10 protect what users receive.

### 5.2 Where tests live

`core/test/properties.test.ts` imports the arbitraries and defines one `it` per property. Each test has a comment with the property number, REQ ids and this file's path, as required by `.kiro/steering/testing.md`. The pbt-on-core-change hook asks for these tests to be re-run when `core/**` changes.

## 6. WebVTT codec detail

- Header `WEBVTT`, blank line, then cue blocks. Each block has an optional identifier line (the cue id), a timing line `HH:MM:SS.mmm --> HH:MM:SS.mmm`, and one or more text lines.
- `serializeVtt` escapes `&` as `&amp;`, `<` as `&lt;` and `>` as `&gt;`. The `-->` sequence becomes `--&gt;`.
- `normalizeCueText` converts CRLF to LF, trims each line, removes blank lines inside the text, and collapses runs of spaces. It is idempotent. Cue text is normalized when it is saved (REQ-EXP-010), so the text approved is the text exported. On export, escaping runs after normalization.
- Each approved cue is a timed cue block. Each extended cue is a `NOTE` block (REQ-EXP-005). Its first line is `cueId <id>: pause <atMs> ms, duration <durationMs> ms`, and its escaped text follows on the next lines. A `NOTE` block has no timing line, so `validateVtt` does not count it as a cue, and `parseVtt` skips it.
- The sidecar is `<projectId>.extended.json`, with `schemaVersion: 1` and `pauses: [{ cueId, atMs, durationMs }]`, all in integer milliseconds (REQ-EXP-011).
- `parseVtt` accepts `MM:SS.mmm` and `HH:MM:SS.mmm`, skips `NOTE` blocks, and unescapes the entities above.
- `validateVtt` reports the first problem with a line number: missing header, malformed timestamp, start not before end, cues out of order, overlapping cues, empty text.
- The `kind="descriptions"` attribute belongs to the HTML `<track>` element, not the file. The file is a plain WebVTT file. W3C H96 notes browsers do not natively support it, so the studio ships a fallback (REQ-EXP-007).

## 7. Worker detail

The worker uses `child_process.execFile` with argument arrays. Commands are built from a small allowlist of filters.

| Stage | Command shape | Output used |
|---|---|---|
| probe | `ffprobe -v error -show_format -show_streams -of json <file>` | duration, streams |
| scenes | `ffmpeg -i <file> -vf select='gt(scene,T)',showinfo -f null -` | cut times from `pts_time` |
| black | `ffmpeg -i <file> -vf blackdetect=d=D:pix_th=P -an -f null -` | black spans for title cards. `D` is `blackMinMs` and `P` is the luma threshold (Assumption A-04) |
| silence | `ffmpeg -i <file> -af silencedetect=noise=N:d=D -f null -` | silence spans. `N` is -30 dB and `D` is 500 ms (Assumption A-05). Speech spans are the complement over `[0, duration)` |
| keyframes | `ffmpeg -ss <t> -i <file> -frames:v 1 <out>` | one image per shot, `t` is the shot midpoint (REQ-SHT-004) |

Parsing of ffmpeg stderr is a pure function tested on recorded text fixtures that are small and original. Real runs on real clips happen at gate G1 and are recorded under `evidence/` only after they happen.

## 8. Error handling

Codes come from the umbrella error taxonomy. `core/` returns `E_VALIDATION`, `E_STATE_ILLEGAL_TRANSITION`, `E_MEASURE_STALE`, `E_PAUSE_DOES_NOT_FIT` and `E_EXPORT_BLOCKED`. Each one is a typed `Result` error, never a thrown exception. The worker returns `E_FFMPEG` and `E_INGEST_*`. The Booth API maps codes to HTTP statuses (see `booth-studio`).

## 9. Open decisions

Defined in the umbrella design section 13. Listed here for the tasks that own them.

| Id | Question | Task |
|---|---|---|
| D-005 | Greedy or dynamic program | PC-T05 |
| D-006 | Speech map beyond `silencedetect` | PC-T12 |
| D-008 | Whether margin applies between two placed cues as well as at gap edges. Decided: yes (REQ-SCH-019) | PC-T05 |
| D-009 | Algorithm 2 and P4 (Assumption A-01, owner decision needed) | PC-T05 |
| D-014 | Authorization checks live in `core/src/authz.ts` | PC-T15 |
