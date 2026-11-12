# T-GATE-01: AWS account, budget alarms, role and one vision call

Paste this whole file into Kiro. It is self-contained. Work on this packet only.

- **Task id:** T-GATE-01
- **Maps to:** T-013 in `.kiro/specs/ghost-narrator/tasks.md`
- **Gate item:** G5
- **Depends on:** none
- **Time box:** 2 hours
- **REQ:** REQ-DRF-003, REQ-SEC-001, REQ-SEC-002, REQ-CST-001, REQ-CST-003, REQ-CST-007, REQ-SEC-011, REQ-SEC-012
- **Owner:** suletetes
- **Status:** Not started. Traceability rows stay Not started until code and a passing test land together.

## Read first

Before any edit, read:

- `AGENTS.md` if present, then every file in `.kiro/steering/` (`product.md`, `honesty.md`, `writing-style.md`, `testing.md`, `security.md`, `aws.md`, `git-workflow.md`, `accessibility.md`, `timing.md`).
- `.kiro/specs/ghost-narrator/requirements.md`, `design.md`, `tasks.md` and `traceability.md`, and the focused spec named in the task's files list.
- `docs/GATE.md` (thresholds G1 to G7 and the decision rule), `docs/COST.md`, `docs/RUNBOOK.md`, `evidence/README.md`, `evidence/HOW-TO-RECORD.md`, `KIRO_USAGE.md`.
- `docs/GATE-TASKS.md` for the index, the dependency order and the conventions shared by all packets.

## Goal

The maintainer's own AWS account is ready for the gate: budget alarms exist, a short-lived credential path exists, no key is in any file, and one vision model call with one image frame has succeeded with the model id read from `BEDROCK_MODEL_ID`. This also settles decision D-007 (which Bedrock vision model).

## Gate item

G5. Thresholds are fixed in `docs/GATE.md` and are not changed after results are seen.

## Prerequisites

- An AWS account owned by the maintainer, with the root user protected by MFA (owner action).
- AWS CLI v2 installed (`aws --version`).
- ffmpeg installed (`ffmpeg -version`) to make a test frame.

## Files to create or edit

- `docs/aws-setup.md` (create): what was set up, in order, with console or CLI steps and no values that identify the account.
- `.env.example` (edit only if a name is missing; names only, never values).
- `.kiro/specs/ghost-narrator/design.md` section 13: change D-007 from Decision pending to the settled model, with the date (the model id string only if the owner agrees to publish it).
- `evidence/gate/g5/` (create): redacted call log.

## Steps

1. Read `.kiro/steering/aws.md`, `security.md` and `docs/COST.md` first. Do not create or change AWS resources yourself. You write the checklist and the owner runs each command in their own terminal. Ask the owner to paste back redacted output.
2. Budgets: tell the owner to create two AWS Budgets cost alarms, one at 25 USD and one at 50 USD, with email notification to the owner. These thresholds are Assumptions (see `docs/COST.md`). Record in `docs/aws-setup.md` that they exist and the date, without the account id.
3. Credentials: prefer IAM Identity Center or a short-lived session for the CLI. If an IAM user is unavoidable, it gets least privilege (Bedrock invoke only) and its keys live only in the owner's AWS CLI profile, never in the repo, `.env.example`, chat, or Vercel.
4. OIDC role (plan only for now): in `docs/aws-setup.md`, describe the role the deploy workflow will assume (trust policy for GitHub OIDC limited to this repository, no long-lived keys). Do not create the workflow file; workflow files stay on branch `chore/ci-workflow`. Creating the role is owner-run and may wait for T-025.
5. Spike bucket (optional, needed by T-GATE-07 only if the upload is timed): a private S3 bucket with Block Public Access on and a lifecycle rule that expires objects after 7 days. Record that it exists. Do not write its name into the repo.
6. Model choice: list the vision-capable models offered in the owner's region with `aws bedrock list-foundation-models` or the console, and check access in the console. Do not guess a model id. Candidate models with Verified prices are in `docs/COST.md`. For a model not listed there, write "check the Bedrock pricing page" and no figure.
7. Make one test frame: `ffmpeg -f lavfi -i testsrc=size=1280x720:rate=1 -frames:v 1 frame.png` (a real frame from the T-GATE-02 clip is better if it exists already). Keep it under `tmp-media/` or, if it is synthetic, under `evidence/gate/g5/`.
8. Call the model once with the Converse API through the AWS CLI, with the model id taken from the environment variable `BEDROCK_MODEL_ID` set in the owner's shell (`aws bedrock-runtime converse --model-id "$BEDROCK_MODEL_ID" ...` with the image as bytes and a text prompt asking for a one sentence description). Save the full response including the `usage` token counts.
9. Redact the saved log: remove the account id, ARNs containing it, and anything else from the `evidence/README.md` redaction rules. Keep the region and the model id. Replace each removal with `[redacted]`.
10. Write `docs/aws-setup.md` with verified facts only: date, region, model id, that two budgets exist, that no key is in the repo. Anything not done is labeled Planned with its task id.

## Acceptance criteria

- `evidence/gate/g5/` holds one redacted call log with a successful response that shows the region, the model id and the token usage.
- The log's model id equals the value the owner exported as `BEDROCK_MODEL_ID`.
- No account id, key, token or signed URL appears anywhere in the repo: `git grep -nE 'AKIA|ASIA|aws_secret'` prints nothing, and a search for 12-digit numbers finds no account id.
- `docs/aws-setup.md` states budgets at 25 and 50 USD exist, with a date, and labels the thresholds Assumption.
- D-007 is changed from Decision pending to the chosen model, or stays pending with the reason.

## Verification commands

Run from the repository root:

- `npm run style:check`
- `npm run spec:check`
- `npm run links:check`
- `git grep -nE 'AKIA|ASIA|aws_secret' -- .` (expected: no output)

Also run before the last commit: `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run style:check`, `npm run kiro:check`, `npm run spec:check`, `npm run links:check`, `npm run ui:contrast`, `npm run tokens:check`. Report each result as it was.

## Time box

2 hours. If the time box ends before the acceptance criteria are met, stop, save what exists, and report what is missing.

## Risks and stop rule

- The chosen model is not enabled in the account or region. Stop rule: if no vision-capable model can be called after 1 hour, save the exact error in `evidence/gate/g5/` as a failed run and mark G5 Fail in T-GATE-10. A failed run is a result.
- A real credential gets pasted into a file or a chat. Stop and tell the owner to rotate it before doing anything else.
- Cost: one image call costs a small amount. Do not loop.

## Evidence to save

Evidence goes under `evidence/` with the paths below, and file names start with the run date (`YYYY-MM-DD`) where a run is involved. Save raw files, redacted per `evidence/README.md`.

- `evidence/gate/g5/2026-11-13-converse-call.log` (redacted CLI command and response, with `usage`).
- `evidence/gate/g5/README.md`: date, region, model id, who ran it, what was redacted.

## Commit suggestions

One concern per commit. Suggested subjects, in order:

- `docs: add AWS setup record for the gate account`
- `docs: record redacted Bedrock vision call for G5`
- `docs: settle D-007 vision model choice`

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
