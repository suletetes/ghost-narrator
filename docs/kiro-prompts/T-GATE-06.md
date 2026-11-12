# T-GATE-06: Minimal scheduler, WebVTT codec and properties P1, P2, P7 at 10,000 runs

Paste this whole file into Kiro. It is self-contained. Work on this packet only.

- **Task id:** T-GATE-06
- **Maps to:** T-017 through PC-T14 (the gate slice of PC-T01 to PC-T05) in `.kiro/specs/ghost-narrator/tasks.md`
- **Gate item:** G4
- **Depends on:** none
- **Time box:** 4 hours
- **REQ:** REQ-SCH-002, REQ-SCH-003, REQ-SCH-005, REQ-EXP-001, REQ-EXP-002, REQ-EXP-008, REQ-SCH-016
- **Owner:** suletetes
- **Status:** Not started. Traceability rows stay Not started until code and a passing test land together.

## Read first

Before any edit, read:

- `AGENTS.md` if present, then every file in `.kiro/steering/` (`product.md`, `honesty.md`, `writing-style.md`, `testing.md`, `security.md`, `aws.md`, `git-workflow.md`, `accessibility.md`, `timing.md`).
- `.kiro/specs/ghost-narrator/requirements.md`, `design.md`, `tasks.md` and `traceability.md`, and the focused spec named in the task's files list.
- `docs/GATE.md` (thresholds G1 to G7 and the decision rule), `docs/COST.md`, `docs/RUNBOOK.md`, `evidence/README.md`, `evidence/HOW-TO-RECORD.md`, `KIRO_USAGE.md`.
- `docs/GATE-TASKS.md` for the index, the dependency order and the conventions shared by all packets.

## Goal

A minimal pure scheduler and WebVTT serializer and parser exist in `core`, with property tests P1, P2 and P7 written first and passing 10,000 fast-check runs each, plus a check that every approved cue is placed, unplaced with a reason, or covered by a labeled pause.

## Gate item

G4. Thresholds are fixed in `docs/GATE.md` and are not changed after results are seen.

## Prerequisites

- Node 22 and `npm ci` done.
- Read `.kiro/specs/projectionist-core/` requirements, design and tasks (PC-T01, PC-T14, and the later PC-T02 to PC-T05), and `.kiro/specs/ghost-narrator/design.md` sections 5 to 8.

## Files to create or edit

- `core/src/config.ts`, `core/src/result.ts` (PC-T01 minimal).
- `core/test/arbitraries.ts`, `core/test/properties.test.ts` (PC-T02).
- `core/src/intervals.ts`, `core/src/gaps.ts` (PC-T03 minimal).
- `core/src/webvtt/serialize.ts`, `core/src/webvtt/parse.ts` (PC-T04 minimal; the validator and CLI stay with PC-T04).
- `core/src/scheduler.ts` (PC-T05 minimal), `core/src/index.ts` additive exports.
- `evidence/gate/g4/` run log and seeds; `evidence/pbt/` for any failure.

## Steps

1. Read `.kiro/steering/testing.md` and the properties list. P1: no two scheduled blocks overlap. P2: every standard cue lies fully inside a gap with at least the margin on both sides. P7: WebVTT serialize then parse round-trips to millisecond precision. Times are integer milliseconds.
2. This is PC-T14, a gate-sized slice of PC-T01 to PC-T05. Do not skip their acceptance criteria that apply to what you write. Leave P3, P4, P5, P6, P8, P9 and P10 as `it.todo` with the REQ id comment, never faked.
3. Test first. Write the arbitraries (gaps with random sizes and speech spans, cues with measured durations as integer ms, read-aloud blocks) and the three properties against the planned function signatures. Run `npm test -- core/test/properties.test.ts` and show the failure (the functions do not exist yet).
4. Add a fourth test for the coverage rule: for any input, every approved cue id appears exactly once in `placed`, `unplaced` (with a reason code) or `pauses`. Write it first too.
5. Implement config and result types, intervals and gap derivation, then the codec, then the scheduler as pure functions with no I/O in `core/src` (ADR 0006). Honor the honest claim: never schedule over speech, over another description, or over a read-aloud title card, and every approved line fits its window or becomes a labeled pause.
6. Use a greedy earliest-fit scheduler unless a failing property says otherwise. Record the choice as an Assumption in the commit body, and leave D-005 pending until P4 and P8 (PC-T05) are run.
7. Run the gate command with 10,000 runs per property. Set `numRuns: 10000` in the test for the gate run, and print the seed in the log. Save the full output.
8. If fast-check finds a failure, save the seed and shrunk counterexample to `evidence/pbt/`, fix the code and not the property, and run again. Save the failing run too.
9. Do not change `traceability.md` statuses for rows that are not fully implemented. Per the rule in that file, a row changes only in the commit that adds the code and a passing test for it.

## Acceptance criteria

- P1, P2 and P7 each pass with `numRuns` of 10000 in one run, and the log shows the seed and the run count for each.
- The coverage test passes: every approved cue appears in `placed`, `unplaced` or `pauses`.
- Tests were committed before the implementation, in earlier commits (`git log` shows the order).
- Every property test comment cites its REQ id and design property number.
- `core/src` has no import of `node:*`, `react` or `@aws-sdk/*`.
- `npm run typecheck`, `npm run lint` and `npm test` pass.

## Verification commands

Run from the repository root:

- `npm test -- core/test/properties.test.ts`
- `npm test`
- `npm run typecheck`
- `npm run lint`
- `npm run format:check`
- `npm run style:check`
- `npm run spec:check`

Also run before the last commit: `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run style:check`, `npm run kiro:check`, `npm run spec:check`, `npm run links:check`, `npm run ui:contrast`, `npm run tokens:check`. Report each result as it was.

## Time box

4 hours. If the time box ends before the acceptance criteria are met, stop, save what exists, and report what is missing.

## Risks and stop rule

- A property fails and the cause is a wrong property, not wrong code. Fix the property only with a recorded reason, never to turn the run green.
- Time overrun. Stop rule: at 4 hours, if P1, P2 and P7 do not pass 10,000 runs, G4 is Fail. Save the failing output.
- Scope creep into lifecycle, pauses beyond a labeled stub, or export. Do not build them here (T-020).

## Evidence to save

Evidence goes under `evidence/` with the paths below, and file names start with the run date (`YYYY-MM-DD`) where a run is involved. Save raw files, redacted per `evidence/README.md`.

- `evidence/gate/g4/2026-11-13-properties-10000.log` (full vitest output with seeds).
- `evidence/gate/g4/coverage-rule.log`.
- `evidence/pbt/` entries for any failure and fix.

## Commit suggestions

One concern per commit. Suggested subjects, in order:

- `test: add arbitraries and failing properties P1, P2 and P7`
- `test: add failing coverage test for approved cues`
- `feat: add minimal WebVTT codec in core`
- `feat: add minimal scheduler in core`
- `docs: record 10,000 run property results for G4`

Commit command (identity is passed per command, never stored in git config):

```bash
git -c user.name="suletetes" -c user.email="sulea841@gmail.com" commit -m "<message>"
# with GIT_AUTHOR_NAME, GIT_AUTHOR_EMAIL, GIT_COMMITTER_NAME and GIT_COMMITTER_EMAIL exported to the same values
```

## Rules for this task

1. Read the specs and steering files above before writing anything. If a file is missing or disagrees with this packet, say so and stop to ask; do not guess.
2. Where this packet says test first, write the test, run it, show it failing, and only then write the implementation. Do not claim a test is meaningful if it never failed.
3. Never claim a result that was not measured. Every number you write comes from a saved file, and you name the file. If a run fails, save the failure and report it. A failed run is a result.
4. Do not change a gate threshold, a requirement or a property to fit a result.
5. Never put credentials, account ids, keys, tokens, signed URLs, invite codes or personal contact details in any file, log, commit message or chat. Redact per `evidence/README.md` and replace removed values with `[redacted]`.
6. Do not create or change real AWS resources from an agent session. Write the steps; the owner runs commands that touch AWS in their own terminal.
7. Writing style: no em dash, no en dash used as a dash (write ranges with the word to), no emoji, sentence case headings. Run `npm run style:check` before every commit.
8. Commits: atomic, conventional subject under 72 characters, staged by file name (never `git add -A`), authored and committed as suletetes, no Co-authored-by trailer, no git config change, no history rewrite, no push. Workflow files stay off `main`.
9. Stay inside this packet. Do not start another packet, and do not build product features that belong to later tasks (T-020 and after).
