# T-GATE-10: Fill the scorecard, apply the decision rule, record the ADR

Paste this whole file into Kiro. It is self-contained. Work on this packet only.

- **Task id:** T-GATE-10
- **Maps to:** T-018 in `.kiro/specs/ghost-narrator/tasks.md`
- **Gate item:** G1 to G7 (decision)
- **Depends on:** T-GATE-04, T-GATE-05, T-GATE-06, T-GATE-07, T-GATE-08, T-GATE-09
- **Time box:** 1 hours
- **REQ:** REQ-PRD-006, REQ-PRD-009
- **Owner:** suletetes
- **Status:** Not started. Traceability rows stay Not started until code and a passing test land together.

## Read first

Before any edit, read:

- `AGENTS.md` if present, then every file in `.kiro/steering/` (`product.md`, `honesty.md`, `writing-style.md`, `testing.md`, `security.md`, `aws.md`, `git-workflow.md`, `accessibility.md`, `timing.md`).
- `.kiro/specs/ghost-narrator/requirements.md`, `design.md`, `tasks.md` and `traceability.md`, and the focused spec named in the task's files list.
- `docs/GATE.md` (thresholds G1 to G7 and the decision rule), `docs/COST.md`, `docs/RUNBOOK.md`, `evidence/README.md`, `evidence/HOW-TO-RECORD.md`, `KIRO_USAGE.md`.
- `docs/GATE-TASKS.md` for the index, the dependency order and the conventions shared by all packets.

## Goal

Fill `docs/GATE.md` from saved evidence only, apply the decision rule exactly as written, and record the decision as an ADR under the next free number (0016 or later).

## Gate item

G1 to G7 (decision). Thresholds are fixed in `docs/GATE.md` and are not changed after results are seen.

## Prerequisites

- All other gate packets are done or explicitly reported as not run.
- A reviewer (the owner) who reads the evidence files.

## Files to create or edit

- `docs/GATE.md` (edit result columns, the result summary and the Status line).
- `docs/adr/NNNN-gate-decision.md` (create, NNNN the next free ADR number, 0016 or later) and the row in `docs/adr/README.md`.
- `README.md` status section (one sentence naming the decision and linking the ADR).
- `.kiro/specs/ghost-narrator/tasks.md` T-018 Done note.

## Steps

1. Open `docs/GATE.md`. For each of G1 to G7 write the Result from the saved file, the Date, and Pass as Pass or Fail. If a gate item was not run, write Not run and treat it as Fail for G1 to G5. Do not edit a threshold. A borderline result is a Fail.
2. Each Result cell must be reproducible from a file named in the Evidence path column. Open the file and compare; do not copy figures from chat.
3. Apply the decision rule: if G1, G2, G3, G4 and G5 all pass, build Ghost Narrator; if any fails, switch to the fallback The Ferryman per `docs/strategy/the-ferryman.md`. G6 and G7 do not block, but G6 must be written down and G7 messages must be sent.
4. Fill the Result summary table: date, commit hash (`git rev-parse HEAD` at the time), G1 to G5 all pass yes or no, decision, decided by.
5. Write the gate ADR under the next free number using the format of the existing ADRs (status, date, owner, related, context, decision, consequences). Related ids: T-018 and the evidence paths. Include the numbers and their evidence paths. Add the row to `docs/adr/README.md`.
6. Update the README status with one factual sentence. Update `docs/KNOWN-LIMITATIONS.md` and `KIRO_USAGE.md` only where a fact changed. Keep traceability statuses as they are; rows change only with code and a passing test.
7. If the decision is to fall back, do not start any code. Record the next step as Planned with an owner task id.

## Acceptance criteria

- Every Result cell in `docs/GATE.md` traces to a saved file; Not run items are stated.
- The decision follows the rule with no threshold changes (`git diff` on the Threshold column is empty).
- The gate ADR file exists with all required fields and appears in the ADR index with status Accepted.
- `npm test` passes (the ADR tests check numbering and the index).

## Verification commands

Run from the repository root:

- `npm test`
- `npm run style:check`
- `npm run links:check`
- `npm run spec:check`
- `git diff docs/GATE.md` shows no change in the Threshold column

Also run before the last commit: `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run style:check`, `npm run kiro:check`, `npm run spec:check`, `npm run links:check`, `npm run ui:contrast`, `npm run tokens:check`. Report each result as it was.

## Time box

1 hours. If the time box ends before the acceptance criteria are met, stop, save what exists, and report what is missing.

## Risks and stop rule

- Pressure to round a result up. Stop rule: if a number is within rounding of the threshold, apply rule 4 (borderline is a fail) and record it.
- Evidence missing for a gate item. Mark it Not run and Fail; do not fill a result from memory.

## Evidence to save

Evidence goes under `evidence/` with the paths below, and file names start with the run date (`YYYY-MM-DD`) where a run is involved. Save raw files, redacted per `evidence/README.md`.

- The edited `docs/GATE.md` and the gate ADR. Evidence folders from earlier packets are only referenced.

## Commit suggestions

One concern per commit. Suggested subjects, in order:

- `docs: fill gate scorecard from saved evidence`
- `docs: add the ADR for the gate decision`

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
