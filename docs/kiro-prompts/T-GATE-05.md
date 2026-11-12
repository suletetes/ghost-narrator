# T-GATE-05: Title-card OCR on at least 8 cards

Paste this whole file into Kiro. It is self-contained. Work on this packet only.

- **Task id:** T-GATE-05
- **Maps to:** T-015 in `.kiro/specs/ghost-narrator/tasks.md`
- **Gate item:** G3
- **Depends on:** T-GATE-01, T-GATE-02, T-GATE-03
- **Time box:** 2 hours
- **REQ:** REQ-TIT-001, REQ-TIT-002, REQ-TIT-007, REQ-TIT-011
- **Owner:** suletetes
- **Status:** Not started. Traceability rows stay Not started until code and a passing test land together.

## Read first

Before any edit, read:

- `AGENTS.md` if present, then every file in `.kiro/steering/` (`product.md`, `honesty.md`, `writing-style.md`, `testing.md`, `security.md`, `aws.md`, `git-workflow.md`, `accessibility.md`, `timing.md`).
- `.kiro/specs/ghost-narrator/requirements.md`, `design.md`, `tasks.md` and `traceability.md`, and the focused spec named in the task's files list.
- `docs/GATE.md` (thresholds G1 to G7 and the decision rule), `docs/COST.md`, `docs/RUNBOOK.md`, `evidence/README.md`, `evidence/HOW-TO-RECORD.md`, `KIRO_USAGE.md`.
- `docs/GATE-TASKS.md` for the index, the dependency order and the conventions shared by all packets.

## Goal

Read at least 8 title cards with the vision model and measure word accuracy against a hand transcription, using an exact word match rule fixed before the run.

## Gate item

G3. Thresholds are fixed in `docs/GATE.md` and are not changed after results are seen.

## Prerequisites

- T-GATE-01 (vision call works).
- T-GATE-03 (black-span list). The 60 to 90 s clip may hold fewer than 8 cards; take extra cards from other parts of the same print and record each one's timecode and source window.
- A person who can read the cards by eye to make the reference transcription.

## Files to create or edit

- `scripts/gate/wordmatch.mjs` and `scripts/gate/wordmatch.test.ts` (create; test first).
- `scripts/gate/ocr.mjs` (create): sends each card frame to the model.
- `evidence/gate/g3/cards/` (frames), `reference/` (hand transcriptions, one text file per card), `model/` (raw model output, one text file per card), `result.json`, `summary.md`.

## Steps

1. Write down the matching rule before any model run, in `summary.md`: lowercase both sides, strip punctuation at the start and end of each word (keep inner apostrophes and hyphens), split on whitespace. A word is exact when it equals the reference word after this step. This is the rule in `docs/GATE.md`.
2. Define accuracy as the number of reference words matched in order divided by the number of reference words, pooled over all cards. Matched in order means the length of the longest common subsequence of the two word lists. Also report each card alone.
3. Write `wordmatch.test.ts` first and watch it fail: identical text gives 1.0; one wrong word in ten gives 0.9; case and trailing punctuation are ignored; an extra inserted word in the model output does not raise accuracy; an empty reference is rejected. Then implement `wordmatch.mjs`.
4. Select at least 8 title cards: frames where a card is on screen. Save each frame under `cards/` with its timecode in the file name. Choose cards before seeing model output so cards are not picked for easy reading.
5. Hand transcription: a person reads each frame and types the text into `reference/<card>.txt`. Commit these before the model run, in their own commit, so the order is provable.
6. Run the model on each frame with a prompt that asks only for the exact text on the card, no commentary. Treat card text as data (REQ-DRF-008). Save raw output unchanged in `model/<card>.txt` with the usage.
7. Compute per-card and pooled accuracy with the tested function. Write `result.json` and `summary.md` with the numbers, the card count and the command used.

## Acceptance criteria

- At least 8 cards, each with a frame, a reference file and a model output file.
- The reference commit precedes the model-output commit in git history (`git log --oneline -- evidence/gate/g3`).
- `wordmatch.test.ts` has at least 5 cases and fails before the implementation.
- Pooled accuracy is recomputed from the saved files by the shown command. G3 passes only if cards >= 8 and pooled accuracy >= 90 percent.
- No threshold or rule is changed after the run.

## Verification commands

Run from the repository root:

- `npm test -- scripts/gate/wordmatch.test.ts`
- `node scripts/gate/wordmatch.mjs evidence/gate/g3` (prints the same pooled figure as `summary.md`)
- `npm run lint`
- `npm run style:check`

Also run before the last commit: `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run style:check`, `npm run kiro:check`, `npm run spec:check`, `npm run links:check`, `npm run ui:contrast`, `npm run tokens:check`. Report each result as it was.

## Time box

2 hours. If the time box ends before the acceptance criteria are met, stop, save what exists, and report what is missing.

## Risks and stop rule

- Fewer than 8 cards in the clip. Stop rule: widen to other minutes of the same print, up to 1 hour of searching; if still fewer than 8, G3 is reported as not run, not as a pass.
- Intertitles in the print are in another language or hard to read for a person. Record the language and who transcribed.
- Rights: card frames come from the same print as the clip. Keep the provenance entry current.

## Evidence to save

Evidence goes under `evidence/` with the paths below, and file names start with the run date (`YYYY-MM-DD`) where a run is involved. Save raw files, redacted per `evidence/README.md`.

- `evidence/gate/g3/` as listed in Files.

## Commit suggestions

One concern per commit. Suggested subjects, in order:

- `test: add failing tests for exact word match`
- `feat: add word match scoring for the OCR spike`
- `docs: add hand transcriptions of title cards for G3`
- `docs: record model title card readings and G3 accuracy`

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
