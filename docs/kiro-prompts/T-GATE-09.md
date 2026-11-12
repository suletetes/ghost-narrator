# T-GATE-09: Outreach to at least 3 blind or low-vision contacts

Paste this whole file into Kiro. It is self-contained. Work on this packet only.

- **Task id:** T-GATE-09
- **Maps to:** T-016 in `.kiro/specs/ghost-narrator/tasks.md`
- **Gate item:** G7
- **Depends on:** none
- **Time box:** 1.5 hours
- **REQ:** REQ-PRD-005
- **Owner:** suletetes
- **Status:** Not started. Traceability rows stay Not started until code and a passing test land together.

## Read first

Before any edit, read:

- `AGENTS.md` if present, then every file in `.kiro/steering/` (`product.md`, `honesty.md`, `writing-style.md`, `testing.md`, `security.md`, `aws.md`, `git-workflow.md`, `accessibility.md`, `timing.md`).
- `.kiro/specs/ghost-narrator/requirements.md`, `design.md`, `tasks.md` and `traceability.md`, and the focused spec named in the task's files list.
- `docs/GATE.md` (thresholds G1 to G7 and the decision rule), `docs/COST.md`, `docs/RUNBOOK.md`, `evidence/README.md`, `evidence/HOW-TO-RECORD.md`, `KIRO_USAGE.md`.
- `docs/GATE-TASKS.md` for the index, the dependency order and the conventions shared by all packets.

## Goal

Send a short, respectful request for feedback on the approach to at least 3 blind or low-vision people the maintainer already has a reason to contact, and record the messages and any replies honestly. A reply is not required by the gate date.

## Gate item

G7. Thresholds are fixed in `docs/GATE.md` and are not changed after results are seen.

## Prerequisites

- The maintainer chooses the contacts from their own network or communities where they are welcome. Kiro does not find, scrape or invent contacts.
- The README status wording (pre-alpha, nothing deployed) is current.

## Files to create or edit

- `evidence/gate/g7/outreach-template.md` (create): the message template.
- `evidence/gate/g7/log.md` (create): table of contacts as C1, C2, C3 with channel type, date sent, reply status, quote permission. No names or contact details.
- `evidence/gate/g7/sent-C1.md`, `sent-C2.md`, `sent-C3.md` (redacted copies of what was actually sent).

## Steps

1. Read `.kiro/steering/product.md`, `honesty.md` and `docs/ACCESSIBILITY.md`. Describe the product only as it is: pre-alpha, AI drafts audio descriptions of a video, a human reviews and approves each one, a scheduler places them so they do not overlap speech. No claim of compliance, quality or user numbers.
2. Write the template in plain language, under 150 words. It says who the maintainer is, what the project is in two sentences, one specific question (for example, what would make a describer's review step trustworthy to you, or what you would check first), that nothing needs to be installed, that replying is optional and no is fine, and that nothing they say will be quoted or shared without their written permission.
3. Put consent notes at the top of the log: no recording without consent; ask separately before quoting; allow withdrawal at any time; store replies only as received text; keep names and contact details out of the repo; do not imply endorsement; do not offer payment unless the owner decided to and says so in the message; do not send the same message to a group thread.
4. The owner sends each message personally from their own account, and tells Kiro only the date and channel type. Kiro never sends anything and never posts on a person's behalf.
5. Redact the saved copies: remove names, handles, emails, links to profiles. Replace with `[redacted]`.
6. When a reply arrives, add it to the log as received, word for word, only if the person gave permission to quote it. Without permission, record only that a reply arrived. Never write feedback that did not arrive.

## Acceptance criteria

- `log.md` shows at least 3 rows with a sent date, and `sent-C1.md` to `sent-C3.md` exist, redacted.
- The template is under 150 words, has one question and an opt-out line.
- No personal data in the repo: the email search in Verification prints nothing.
- No reply text is present unless marked as received with a date and a permission value.

## Verification commands

Run from the repository root:

- `git grep -nE '@[a-z0-9.-]+\.[a-z]{2,}' -- evidence/gate/g7` (expected: no output)
- `npm run style:check`
- `npm run links:check`

Also run before the last commit: `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run style:check`, `npm run kiro:check`, `npm run spec:check`, `npm run links:check`, `npm run ui:contrast`, `npm run tokens:check`. Report each result as it was.

## Time box

1.5 hours. If the time box ends before the acceptance criteria are met, stop, save what exists, and report what is missing.

## Risks and stop rule

- Fewer than 3 contacts available. Stop rule: send to as many as the owner can honestly reach and report the count; G7 is Fail below 3, though it does not block the build decision.
- Pressure on the contact. Keep the ask small and the opt-out clear.
- Quoting without permission. Do not.

## Evidence to save

Evidence goes under `evidence/` with the paths below, and file names start with the run date (`YYYY-MM-DD`) where a run is involved. Save raw files, redacted per `evidence/README.md`.

- `evidence/gate/g7/outreach-template.md`, `log.md`, `sent-C1.md` to `sent-C3.md`.

## Commit suggestions

One concern per commit. Suggested subjects, in order:

- `docs: add outreach template and consent notes for G7`
- `docs: record redacted outreach messages for G7`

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
