# T-GATE-07: End to end clip to WebVTT under 5 minutes

Paste this whole file into Kiro. It is self-contained. Work on this packet only.

- **Task id:** T-GATE-07
- **Maps to:** T-014 (G1 half) in `.kiro/specs/ghost-narrator/tasks.md`
- **Gate item:** G1
- **Depends on:** T-GATE-03, T-GATE-04, T-GATE-06
- **Time box:** 2 hours
- **REQ:** REQ-PRD-001, REQ-DRF-001, REQ-EXP-001, REQ-SCH-015
- **Owner:** suletetes
- **Status:** Not started. Traceability rows stay Not started until code and a passing test land together.

## Read first

Before any edit, read:

- `AGENTS.md` if present, then every file in `.kiro/steering/` (`product.md`, `honesty.md`, `writing-style.md`, `testing.md`, `security.md`, `aws.md`, `git-workflow.md`, `accessibility.md`, `timing.md`).
- `.kiro/specs/ghost-narrator/requirements.md`, `design.md`, `tasks.md` and `traceability.md`, and the focused spec named in the task's files list.
- `docs/GATE.md` (thresholds G1 to G7 and the decision rule), `docs/COST.md`, `docs/RUNBOOK.md`, `evidence/README.md`, `evidence/HOW-TO-RECORD.md`, `KIRO_USAGE.md`.
- `docs/GATE-TASKS.md` for the index, the dependency order and the conventions shared by all packets.

## Goal

Run the whole spike pipeline once on the 60 to 90 s clip, from the start marker to a written WebVTT file, and time it with a stopwatch log. Pass if wall-clock time is under 5 minutes (300 seconds).

## Gate item

G1. Thresholds are fixed in `docs/GATE.md` and are not changed after results are seen.

## Prerequisites

- T-GATE-03 (ffmpeg stages), T-GATE-04 (drafter), T-GATE-06 (scheduler and codec) done.
- T-GATE-01 credentials and `BEDROCK_MODEL_ID` in the owner's shell. Polly access for measuring speech length.

## Files to create or edit

- `scripts/gate/run-clip.mjs` (create): runs the stages in order and writes a timing log.
- `scripts/gate/timing.mjs` and `scripts/gate/timing.test.ts` (create first): the stage timer and the log format.
- `evidence/gate/g1/run-01.log`, `run-01.vtt`, `run-01.usage.json`, `README.md`.

## Steps

1. Decide and write down the start marker before running. G1 says from upload start to WebVTT written. Recommended: include the upload to the spike bucket from T-GATE-01 in the timed span. If the owner uses a local file instead, the log must say so and the figure is labeled local only.
2. Write the timer test first: stages recorded in order with start and end in ms from a monotonic clock, total equals end minus start, log lines are plain text. Watch it fail, then implement.
3. Pipeline stages in order: upload, probe, scene detect with the chosen threshold and 1 s merge, black spans, keyframes, draft cues (T-GATE-04 drafter), measure each cue's speech length (Polly Neural through the CLI or SDK, length read from the audio, not estimated), schedule, serialize WebVTT.
4. Review step: ADR 0007 requires human approval for every description. The timing run is a machine-time measurement. State in the log that the spike marks cues approved for this timing run only, and that the output is not published as approved. Human review time is not counted, and the log says so.
5. Run it once cold. Do not warm caches by running twice and reporting the second run. If you run more than once, save all runs and report the first as the gate figure, unless the first failed for a non-pipeline reason that is logged.
6. Write the VTT with the T-GATE-06 serializer. Check it parses back with the T-GATE-06 parser and that `ffmpeg -v error -i run-01.vtt -f null -` reads it without error.
7. Save token usage and Polly character counts for T-GATE-08. Redact per `evidence/README.md`.

## Acceptance criteria

- `run-01.log` shows stage start and end times and a total in seconds, with total < 300.
- `run-01.vtt` exists, starts with `WEBVTT`, parses with the project parser, and contains only cues the scheduler placed.
- The start marker is stated in the log and in `README.md`.
- Usage counts are saved for T-GATE-08.

## Verification commands

Run from the repository root:

- `npm test -- scripts/gate/timing.test.ts`
- `head -1 evidence/gate/g1/run-01.vtt` prints `WEBVTT`
- `ffmpeg -v error -i evidence/gate/g1/run-01.vtt -f null -` exits 0
- `npm run style:check`

Also run before the last commit: `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run style:check`, `npm run kiro:check`, `npm run spec:check`, `npm run links:check`, `npm run ui:contrast`, `npm run tokens:check`. Report each result as it was.

## Time box

2 hours. If the time box ends before the acceptance criteria are met, stop, save what exists, and report what is missing.

## Risks and stop rule

- Total is over 300 s. That is a Fail, not a rerun until it passes. Record where the time went; slow stages are the finding.
- Model throttling. Record the error text and the retry count.
- Credential expired mid-run. Rerun and save both logs.

## Evidence to save

Evidence goes under `evidence/` with the paths below, and file names start with the run date (`YYYY-MM-DD`) where a run is involved. Save raw files, redacted per `evidence/README.md`.

- `evidence/gate/g1/run-01.log`, `run-01.vtt`, `run-01.usage.json`, `README.md`.

## Commit suggestions

One concern per commit. Suggested subjects, in order:

- `test: add failing test for the stage timer`
- `feat: add end to end spike runner for the gate clip`
- `docs: record G1 run log and WebVTT output`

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
