# T-GATE-11: Review generated Stitch screens against the UI audit prompt

Paste this whole file into Kiro. It is self-contained. Work on this packet only.

- **Task id:** T-GATE-11
- **Maps to:** T-019 follow-up in `.kiro/specs/ghost-narrator/tasks.md`
- **Gate item:** None (UI review, not a G item)
- **Depends on:** none
- **Time box:** 2 hours
- **REQ:** REQ-STU-008, REQ-A11Y-001, REQ-A11Y-002, REQ-STU-013
- **Owner:** suletetes
- **Status:** Not started. Traceability rows stay Not started until code and a passing test land together.

## Read first

Before any edit, read:

- `AGENTS.md` if present, then every file in `.kiro/steering/` (`product.md`, `honesty.md`, `writing-style.md`, `testing.md`, `security.md`, `aws.md`, `git-workflow.md`, `accessibility.md`, `timing.md`).
- `.kiro/specs/ghost-narrator/requirements.md`, `design.md`, `tasks.md` and `traceability.md`, and the focused spec named in the task's files list.
- `docs/GATE.md` (thresholds G1 to G7 and the decision rule), `docs/COST.md`, `docs/RUNBOOK.md`, `evidence/README.md`, `evidence/HOW-TO-RECORD.md`, `KIRO_USAGE.md`.
- `docs/GATE-TASKS.md` for the index, the dependency order and the conventions shared by all packets.

## Goal

Before anything is built from the Stitch screens, review each generated screen against `ghost-narrator-ui/UI_AUDIT_PROMPT.md` and record the result in `ghost-narrator-ui/REVIEW_LOG.md` using only the labels Verified, Partial, Not verified and Blocked.

## Gate item

None (UI review, not a G item). Thresholds are fixed in `docs/GATE.md` and are not changed after results are seen.

## Prerequisites

- The owner has generated screens with `ghost-narrator-ui/STITCH_PROMPT.md` and exported them (HTML and screenshots) to a folder the owner names. If no screens exist yet, stop: there is nothing to review.
- A browser is available to open exported HTML at the listed widths.

## Files to create or edit

- `ghost-narrator-ui/REVIEW_LOG.md` (fill in the rows of the committed template; repeat the table once per screen S01 to S15 that exists).
- `evidence/ui-review/` for screenshots and measurement output (create only from real inspections).

## Steps

1. Read `ghost-narrator-ui/UI_AUDIT_PROMPT.md` in full, `STITCH_PROMPT.md` section 5 (QA checklist) and `ui.md`. WCAG items are a diagnostic checklist, never a conformance claim.
2. List the screens that exist (S01 to S15). Audit only screens that exist. For a screen that was not generated, write Not verified with the reason; do not audit it from the prompt text.
3. For each screen and each row of the log, mark exactly one of Verified, Partial, Not verified, Blocked, and fill the Evidence column with the exact thing used: command, file, viewport width, tool and version.
4. Run `npm run ui:contrast` and `npm run tokens:check`, and record the output as evidence for token pairs. Contrast on a generated screen is measured from computed colors in the opened page, not guessed from token names.
5. Check widths 320, 375, 640, 768, 1024 and 1280 CSS pixels, plus 200 percent zoom. Any width not tested is recorded as Not verified.
6. Walk the AI-look table (14 checks) and the writing-style checks. Search the exported HTML text and accessible names for U+2014, spaced U+2013 and emoji.
7. Record each defect with screen, element, impact, requirement id, a focused fix and priority P0, P1 or P2. A zero-defect log is valid only if every row has evidence.
8. Do not edit generated screens or write application code in this task. The output is the log and evidence only.

## Acceptance criteria

- Every row of `REVIEW_LOG.md` for each existing screen has exactly one of the four labels, and an Evidence cell that is not empty for Verified and Partial.
- Screens not generated are listed as Not verified with the reason.
- The log makes no compliance or conformance claim.
- `npm run ui:contrast` and `npm run tokens:check` outputs are saved.

## Verification commands

Run from the repository root:

- `npm run ui:contrast`
- `npm run tokens:check`
- `npm run style:check`
- `npm run links:check`
- `npm test`

Also run before the last commit: `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run style:check`, `npm run kiro:check`, `npm run spec:check`, `npm run links:check`, `npm run ui:contrast`, `npm run tokens:check`. Report each result as it was.

## Time box

2 hours. If the time box ends before the acceptance criteria are met, stop, save what exists, and report what is missing.

## Risks and stop rule

- Screens are not ready by the time box. Stop rule: log what exists and mark the rest Not verified.
- Temptation to fix the screens while reviewing. Do not; list the fix.

## Evidence to save

Evidence goes under `evidence/` with the paths below, and file names start with the run date (`YYYY-MM-DD`) where a run is involved. Save raw files, redacted per `evidence/README.md`.

- `ghost-narrator-ui/REVIEW_LOG.md` (filled) and `evidence/ui-review/<date>-<screen>-<width>.png` with a manifest.

## Commit suggestions

One concern per commit. Suggested subjects, in order:

- `docs: record review of Stitch screens S01 to S05 against the audit prompt`
- `docs: record UI contrast and token check output`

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
