# T-GATE-08: Cost per video minute from the G1 run

Paste this whole file into Kiro. It is self-contained. Work on this packet only.

- **Task id:** T-GATE-08
- **Maps to:** T-017 (G6 half), input to T-030 in `.kiro/specs/ghost-narrator/tasks.md`
- **Gate item:** G6
- **Depends on:** T-GATE-07
- **Time box:** 1 hours
- **REQ:** REQ-CST-002, REQ-PRD-005
- **Owner:** suletetes
- **Status:** Not started. Traceability rows stay Not started until code and a passing test land together.

## Read first

Before any edit, read:

- `AGENTS.md` if present, then every file in `.kiro/steering/` (`product.md`, `honesty.md`, `writing-style.md`, `testing.md`, `security.md`, `aws.md`, `git-workflow.md`, `accessibility.md`, `timing.md`).
- `.kiro/specs/ghost-narrator/requirements.md`, `design.md`, `tasks.md` and `traceability.md`, and the focused spec named in the task's files list.
- `docs/GATE.md` (thresholds G1 to G7 and the decision rule), `docs/COST.md`, `docs/RUNBOOK.md`, `evidence/README.md`, `evidence/HOW-TO-RECORD.md`, `KIRO_USAGE.md`.
- `docs/GATE-TASKS.md` for the index, the dependency order and the conventions shared by all packets.

## Goal

Compute and write down cost per video minute from the real usage of the G1 run, with every input shown, and update `docs/COST.md` so the Not measured row names the measured figure and its evidence path.

## Gate item

G6. Thresholds are fixed in `docs/GATE.md` and are not changed after results are seen.

## Prerequisites

- T-GATE-07 done with its usage file.
- `docs/COST.md` read in full (price table, retrieval dates, the section How cost per minute will be computed).

## Files to create or edit

- `evidence/gate/g6/cost-per-minute.md` (create).
- `scripts/gate/cost-calc.mjs` and `scripts/gate/cost-calc.test.ts` (create, test first): pure arithmetic from a usage JSON and a price JSON.
- `docs/COST.md` (edit the Cost per video minute row only, and the Status line if needed).
- `scripts/check-docs.test.ts` is read, not edited, unless a new label is needed.

## Steps

1. Read the label vocabulary enforced by `scripts/check-docs.test.ts` before editing `docs/COST.md`. Keep to it. If no existing label fits a measured figure, add the label and its test in the same commit and say so.
2. Write the calculation test first: given a usage JSON (input tokens, output tokens, Polly characters, clip minutes) and unit prices, the function returns cost components and cost per minute. Use small round numbers in the test so the expected answer is checkable by hand. Watch it fail.
3. Collect inputs from the G1 run: model input tokens, output tokens (from response `usage`), Polly characters, clip length in minutes from `ffprobe`. Lambda, S3 and DynamoDB were not used in the local spike; list them as Not measured and exclude them rather than guess.
4. Unit prices: take them from `docs/COST.md` with their retrieval dates. If the model id used is not listed there, write "check the Bedrock pricing page" and record the page date next to the figure; do not state a price from memory.
5. Compute cost per minute = (sum of measured cost components) / clip minutes. Show the formula, each input, each unit price and the date.
6. Reconcile with the bill or the console usage view when it shows the run. Billing data can lag the run; if it has not appeared by the time box, write that the reconciliation is pending and keep the response-usage figure as the number.
7. Update `docs/COST.md`: the Cost per video minute row gets the figure, the run date and the evidence path, and says which services were excluded. Do not restate prices elsewhere.

## Acceptance criteria

- `cost-per-minute.md` shows inputs, unit prices with dates, formula, result in USD per video minute, and the excluded services.
- `cost-calc.test.ts` has at least 3 cases, fails before the implementation and passes after.
- `docs/COST.md` row updated with date and evidence path; the docs tests still pass.
- No price appears that is not in `docs/COST.md` with a status.

## Verification commands

Run from the repository root:

- `npm test -- scripts/gate/cost-calc.test.ts`
- `npm test`
- `npm run style:check`
- `npm run links:check`

Also run before the last commit: `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run style:check`, `npm run kiro:check`, `npm run spec:check`, `npm run links:check`, `npm run ui:contrast`, `npm run tokens:check`. Report each result as it was.

## Time box

1 hours. If the time box ends before the acceptance criteria are met, stop, save what exists, and report what is missing.

## Risks and stop rule

- Usage file is incomplete because T-GATE-07 did not save it. Stop rule: do not estimate; report G6 as not measured and name what is missing.
- The model's price is not in `docs/COST.md`. Look up the page and record its date, or leave the figure unstated.

## Evidence to save

Evidence goes under `evidence/` with the paths below, and file names start with the run date (`YYYY-MM-DD`) where a run is involved. Save raw files, redacted per `evidence/README.md`.

- `evidence/gate/g6/cost-per-minute.md`, `usage.json` copy, `calc-output.log` (output of `scripts/gate/cost-calc.mjs`).

## Commit suggestions

One concern per commit. Suggested subjects, in order:

- `test: add failing test for cost per minute calculation`
- `feat: add cost per minute calculation for the gate`
- `docs: record measured cost per video minute for G6`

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
