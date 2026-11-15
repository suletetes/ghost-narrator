# RESUME: Ghost Narrator audit, fixes and verification

> Superseded. This handoff predates PR #11. Current state is in `docs/AUDIT-2026-11-15.md` and `TODO.md`. The branch and PR named below no longer apply. The owner should decide whether to remove this file before submission.

Use this file to resume the work. It records what was done, what the owner still has to decide, and what to run next. Read it fully before you change anything.

## 0. Credentials warning (read first)

Bedrock API keys were pasted into a chat during this work. Treat every one of them as leaked. Rotate or revoke all Bedrock API keys in the AWS console before you run any AWS call. Do not write any key into this repo, a commit, a log, or a PR. The G5 evidence in `evidence/gate/g5/` is already redacted. Keep it that way.

## 1. Where the work lives

- Repo: `suletetes/ghost-narrator`, default branch `main`.
- Working branch: `feat/spec-audit-and-full-implementation`.
- Branch HEAD on origin: `5030cb6`. It is pushed, the working tree is clean except for two generated evidence files (see section 7).
- Commits on the branch ahead of `main`: 441. All authored and committed as `suletetes <sulea841@gmail.com>`, with `Signed-off-by`.
- Draft PR: https://github.com/suletetes/ghost-narrator/pull/9 (draft, open, head `5030cb6`). The PR body is from an earlier partial run. It must be rewritten (see section 8).
- Gitignored records: the workflow records live in `.agents/` on this machine only, not in git:
  - `.agents/tasks/ghost-narrator-feat-spec-audit-and-full-implementation/` holds the FEAT-001 to FEAT-005 records, `final-report.md`, `verdict.json`, and the gate files.
  - `.agents/tasks/ghost-narrator-full-audit-and-fix/` holds the subsystem audits (`audit/*.md`, `reviews/*.md`, `gates/*.json`, `audit/checks/`).
  - If this sandbox is lost, these records are lost. Their conclusions are summarised below.

## 2. Workflow runs

| Run ID | Label | State | What it did |
|---|---|---|---|
| `wf_2b937aec90571630` | ghost-narrator-spec-audit-and-build | completed, partial | Spec audit (130 findings), spec tightening, FEAT-001 to FEAT-005 implementation, integration loop (11 passes), PR step (failed on auth), final report. |
| `wf_f49aad3e234ebe1f` | ghost-narrator-feat-003-remainder | completed | BS-T08 to BS-T15 and final checks for FEAT-003. |
| `wf_039ba3093fa56102` | ghost-narrator-full-audit-and-fix | paused at `verify/loop` (iteration limit 3) | Full subsystem audit (core, worker, projectionist-mcp, usher, booth, infra, ci-tooling, docs), then verify. |

To resume `wf_039ba3093fa56102`: use `inspect_workflow`, then either grant more iterations with `extend_repeat` on `verify/loop`, or end the repeat with `update_status` (nodeId `verify/loop`, status `completed`). Then let the `report` step run. If the run was interrupted by a restart, set the run to `running` with `update_status` (no nodeId).

## 3. Constraints that apply to every remaining action

1. Commits: `git -c user.name="suletetes" -c user.email="sulea841@gmail.com" commit -s`. Author and committer must both be `suletetes <sulea841@gmail.com>`.
2. Atomic commits: one fix per commit, with its test in the same commit.
3. Never force push. Never `git reset --hard`, `git clean`, or `rm -rf`. Never amend a commit that is already on origin.
4. Never commit to `main`.
5. Owner-only paths: do not edit `.kiro/specs/` or `.kiro/steering/` unless the owner gives written permission for a named file. The approved Phase 1 spec-tightening change set (26 files) is already on the branch. Do not extend it.
6. No deploys. No real AWS resource creation. No Bedrock, Polly, ffmpeg, or Docker runs against real services unless the owner asks for them. Mocked and fake-client tests are fine.
7. Every check must be run and its exit code recorded. Do not mark anything passed without running it.
8. `gh` auth: `gh api` REST calls worked for PR #9 creation. `gh pr create` and other GraphQL subcommands do not. Use `gh api`.

## 4. History (what happened, in order)

1. **Setup.** Repo `ghost-narrator` synced to `main` at `210720f`. The caveman and agentic skill repos were cloned, but they cannot be loaded into this session, so they were not activated.
2. **Spec audit (phase 1).** An audit of the specs found 130 findings (9 blocker, 15 high, 87 medium, 19 low) in `.kiro/specs/SPEC_AUDIT.md`. Specs were tightened (102 resolved, 28 left as owner assumptions). The spec-review loop ended at its limit with `CHANGES_REQUESTED`. The owner later chose to continue.
3. **Implementation plan.** The planner produced 75 items in five FEATs (core, pipeline, booth, tools, infra-release).
4. **FEAT-001 (core scheduler, types, PBT).** Done except the owner-gated items below. Algorithm 2 is an exact dynamic program (ADR 0014, option A). Property P4 is an expected failure: the shipped scheduler does not meet REQ-SCH-011 as written. Type drift vs design section 3 remains (`ReadAloud` `flagged` and `textNotRead`, `UnplacedReason` `pause-max`).
5. **FEAT-002 (worker).** Complete per its record. Accepted deviation R-04: worker budget kept at 900 s. The Booth liveness rule marks a stopped stage failed.
6. **FEAT-003 (Booth studio, BS-T08 to BS-T15).** Implementation done with partial status. BS-T11 runtime audio mix is blocked on FEAT-005 and ffmpeg. BS-T13 demo bundle is blocked on owner item T-026. BS-T14 server-path journeys need owner approval of test-only switches. BS-T15 AC-ABOUT-1 needs an owner decision. REQ-CRT-003 (critic shortening route) was built later in the integration loop.
7. **FEAT-004 (MCP / projectionist).** Complete. Chosen build: esbuild bundle of the MCP server into `mcp/projectionist/dist/index.js` (orchestrator choice, not owner confirmation).
8. **FEAT-005 (infra, injection tests, release).** Complete under choice A: the draft schema is strict, so an extra key such as `status` fails validation. Retry once, then `E_VISION_INVALID`.
9. **Browser gate.** Playwright ran 18 to 20 passed, but every journey stubs `/api` with `page.route`. No automated run goes through the server. Real-server journeys are an owner item.
10. **Integration loop (11 passes).** Many fixes: measure path via worker (`E_POLLY` fixed), cue edit version handling, export and shorten actions, audit view, demo controls (speech span and gap, on the sample only), AC-STU-2 cue window and reason, production-only memory guard for the repository, retention docs, cue cap N = 50 for PATCH re-measure, S3 delete cleanup, Bedrock IAM grant (scoped), worker timeout 900 s.
11. **PR step (wf_2b937…).** Failed on `gh` auth. The branch was pushed manually and PR #9 was opened as a draft through `gh api`.
12. **Full audit (wf_039ba…).** Subsystems in order: core (approved after 2 passes), worker (approved after 2 passes), projectionist-mcp (code fixed; record items left open), usher (approved after 2 passes; C1 escape, JSON path, hook test), booth (4 passes; R-03 Playwright passed later), infra (approved after 2 passes), ci-tooling (approved; CI now builds projectionist before tests, owner-confirmed option a), docs (about 12 passes; the four audit-2026 files and owner spec files read by cited lines). Verify loop: Playwright 20 of 20 at HEAD `5030cb6`; every CI check passed except `spec:check`. The verify review still rejects with six blockers (see section 6).

## 5. Decisions and their status

### 5a. Orchestrator choices (made under the owner's delegation; owner must confirm)

- esbuild bundling of the MCP server (FEAT-004).
- Strict draft schema that rejects extra keys (FEAT-005, injection case 3).
- Production-only guard: `getRepository` throws when `NODE_ENV=production` and `DDB_TABLE` is unset. Dev and tests keep the in-memory store.
- Measure path: the Booth calls a worker measure event when `POLLY_VOICE_IDS` and the worker are configured.
- Cue cap N = 50 on PATCH voice or rate re-measure. Not a measured limit. Replace after a timed deployed run.
- Speech-span and gap controls on `/demo` (sample bundle only, nothing saved, A-18 still open).
- Worker budget kept at 900 s (R-04, accepted deviation in FEAT-002).
- Accepted: 26 spec and steering files changed under the Phase 1 spec-tightening request.
- Commit subjects `bd94b87` (83 chars) and `0f92708` (75 chars) exceed the 72-char rule. Recorded as a deviation. Rewording needs a force push because they are already on origin. Owner decision.
- Infra retention: video, keyframes and exports are not expired by lifecycle rule. Docs say so (D-010 open).
- Docs scope: generated `stitch_ghostnarrator` s01 to s15 `code.html` and `stitch.css` are out of scope (generated, no authored text).

### 5b. Owner confirmations already given

- CI option (a): the CI workflow builds the projectionist server before `npm test`. The MCP entry stays enabled. Confirmed in writing.
- G5 pass: one real Bedrock Converse call (`amazon.nova-lite-v1:0`, us-east-1) returned HTTP 200. Evidence: `evidence/gate/g5/` (redacted). Recorded as a PASS.

### 5c. Owner items still open (only the owner can decide)

1. **`spec:check` drift (OG-1 / O-2):** amend `design.md` section 3 for `ReadAloud` (`flagged`, `textNotRead`) and `UnplacedReason` (`pause-max`), or change the code. Currently exits 1. Every other check passes.
2. **P4 scheduler gap:** amend REQ-SCH-011 to the count property (ADR 0014, option A), or accept the expected failure. Test stays `it.fails`.
3. **Retention (D-010, A-17):** the owner sets the retention period for video, keyframes and exports. Then an expiry rule can be added.
4. **Gate decision and waiver:** G1 (60 to 90 s clip under 5 min), G2 (20 cues rated by a person, at least 60% usable), G3 (OCR at least 90% exact on 8 title cards), G6 (cost per minute from G1), G7 (outreach to 3 blind or low-vision contacts). None has evidence. The Decision row in `docs/GATE.md` is blank. The gate deadline was 2026-11-13. Only the owner can record a build or fallback decision. Do not record one on the owner's behalf.
5. **Test-only switches:** approve or decline an in-memory upload store and a fake drafter (refused by the production build) so Playwright can run the real server journeys. Until then, browser checks are mocked-API only.
6. **Demo bundle (T-026, D-011):** the recorded demo run that AC-DEMO-2 and AC-DEMO-3 need. Recorded as blocked.
7. **A-18 (demo control design):** confirm or change the speech-span and gap controls on `/demo`.
8. **A-29 and the CATALOG.json shape:** shared-code location and catalog format, unconfirmed.
9. **AC-ABOUT-1 (multi-user collaboration row):** no task id in `impl-plan.md`. Owner decision.
10. **Manual and external items:** T-013 to T-016, T-018, T-033, T-038, D-006, D-012, D-013, human reviews, real AWS, Bedrock, Polly, ffmpeg and Docker runs, and deployment.
11. **Session cookie expiry handling:** `apps/booth/lib/session.ts` (NIT, not fixed).
12. **Commit subject reword** (see 5a).
13. **Owner items in the audit records:** core OI-2 to OI-9; worker (18 open, including owner items); projectionist-mcp O-MCP-1 to O-MCP-12; usher O-U1 to O-U7 and the F5 deviation; booth O-6 to O-14, D-004 and O-14 (R-03, now run); infra I-09 to I-19; ci-tooling CO-2 to CO-14; docs O-1, O-13, O-20 to O-29. Full lists are in the gitignored `audit/*.md` files.

## 6. Defects still open (priority order)

These are real product defects, not record gaps. Fix them first in the verify section.

1. **Booth writes are not atomic and can overwrite worker data (V-4).** A Booth write can overwrite a cue or timeline the worker just saved. Fix with conditional writes that compare the version the Booth read, and add a test that a concurrent worker write is not lost.
2. **Worker async retry can duplicate cues (V-3).** The async retry path has no guard against writing the same cue twice. Add an idempotency key (per shot and attempt) and a test that a retry does not create a second cue.
3. **Shot retry can duplicate a cue (V-7).** Newly reachable after R-01 (shot retry with `shotIds`). Add a test that a retry replaces, rather than adds to, the shot's cues.
4. **REQ-AUD-003 provenance is neither implemented nor recorded (V-6).** Either implement the provenance fields the requirement names, with a test, or record the gap as an open item with the requirement ID.
5. **Hand-off rows have no owning audit row (V-5/V-1).** Each hand-off in the audit inventory needs one owning row, or an explicit owner item.
6. **Inventory read-by cell empty (V-1 record).** Fill it, or mark the row with the reason.
7. **Session cookie expiry (NIT).** Handle an expired cookie cleanly in `apps/booth/lib/session.ts`, with a test.
8. **Worker budget (R-04).** Accepted deviation. Do not change.
9. **Long commit subjects.** Decision in 5a.

Other known gaps, recorded and not fixed:
- Browser journeys stub `/api` (owner approval needed).
- Real ffmpeg, Bedrock, Polly and Docker runs were not done here (not available in the sandbox).
- The audit-log tamper row was corrected (SECURITY-MODEL.md row 41 now Built).
- Retention: no expiry rule. Docs say so.

## 7. Working-tree state

Two evidence files are modified by the Playwright run and are not committed:
- `evidence/a11y/playwright-results.json`
- `evidence/booth-e2e/html/index.html`

These are generated. Do not commit them unless you are regenerating the evidence on purpose. If you do, commit them in their own commit.

## 8. Remaining actions (in order)

### Step 1. Resolve the verify loop (`wf_039ba3093fa56102`, `verify/loop`)

Verify is the last gate. It has to prove that the final HEAD runs as intended.

1. Check that HEAD equals the commit the verify records cite. If HEAD moved, rerun everything.
2. Fix the six open defects in section 6 (items 1 to 6) with one test each. One fix per commit.
3. Run every CI check in `package.json` and `.github/workflows/ci.yml` at the final HEAD, and save each log with its exit code under `audit/checks/`. The scripts are: `lint`, `typecheck`, `test`, `test:props`, `style:check`, `kiro:check`, `spec:check` (expected to fail: owner item), `links:check`, `ui:contrast`, `format:check`, `tokens:check`, `validate:vtt`, `usher:lint`, and the Booth build. Run them in that order and record each exit code.
4. Run Playwright at the final HEAD with the explicit config: `npx playwright test --config apps/booth/playwright.config.ts apps/booth/e2e`. Save the log and the JSON results. Record the commit they cover.
5. Re-check the verify review criteria in section 9. Every criterion must be YES or listed as an owner item.
6. Write the verify verdict. If anything is open, say what and why.

If you cannot finish the verify loop within your remaining credits, skip steps 2 to 3 and do this instead: run only `npm run typecheck`, `npm test`, `npm run spec:check` and the Playwright suite at HEAD. Record the exit codes, and list every open defect in section 6 in the PR body.

### Step 2. Fix defects (if credits allow)

Use the order in section 6. Each fix needs a red test first (it must fail before the fix), then the fix, then a green run. Record the red run and the green run.

### Step 3. Final report

Write `final-report.md` under the audit folder. It must list, per subsystem: what was fixed (with commit hashes), what is open (with the owner item ID), and what was run (command and exit code). Use section 5c for the owner items.

### Step 4. Update the PR

Rewrite the body of PR #9 with `gh api repos/suletetes/ghost-narrator/pulls/9 -X PATCH -f body=...`. The new body must list:
- the final HEAD;
- the owner items in section 5c;
- the orchestrator choices in section 5a;
- the open defects in section 6, if any remain.

Leave the PR as a draft until the owner has answered items 1, 2, 4 and 5 in section 5c.

### Step 5. Push

Before pushing, run the identity and sign-off check on every unpushed commit, and the secret scan:
- `git log origin/feat/spec-audit-and-full-implementation..HEAD --format='%an <%ae>|%cn <%ce>'` must show only `suletetes <sulea841@gmail.com>`.
- Every commit must have `Signed-off-by: suletetes <sulea841@gmail.com>`.
- `git log -p origin/...HEAD | grep -E 'ABSK[A-Za-z0-9+/=]{20,}|AKIA[0-9A-Z]{16}|AWS_BEARER_TOKEN_BEDROCK='` must print nothing.

Then `git push origin feat/spec-audit-and-full-implementation`. Never force.

## 9. Verify review criteria (done means all YES)

1. Every CI script in section 8 step 1.3 has an exit code at the final HEAD. `spec:check` exits 1 only for the owner item.
2. Playwright passes at the final HEAD with the explicit config, and the log names that HEAD.
3. Every fixed defect in section 6 has a test that failed before the fix.
4. No file under `.kiro/specs/` or `.kiro/steering/` changed since the Phase 1 change set (26 files).
5. Every commit on the branch is authored and committed as `suletetes <sulea841@gmail.com>` and signed off.
6. No key, account ID or token appears in any committed file or any commit diff.
7. Every owner item in section 5c is listed in the PR body and in the final report.
8. No commit touches `main`.

## 9a. Quick reference

- Branch: `feat/spec-audit-and-full-implementation` (origin `5030cb6` before this file was added).
- PR: #9 (draft).
- Owner: `suletetes <sulea841@gmail.com>`.
- The spec change set: 26 files under `.kiro/specs` and `.kiro/steering` (approved under the Phase 1 request).
- Verified at `5030cb6`: Playwright 20 of 20; all CI checks exit 0 except `spec:check` (owner drift).
- Gitignored records: `.agents/tasks/...` (not in git; local only).

## 10. Files you should read first

- `docs/GATE.md`: the gate table, the blank Decision row, and the G5 pass.
- `evidence/gate/g5/RUN-LOG.md`: the G5 evidence (redacted).
- `TODO.md`: the open owner items, written before the audit passes. Some lines are out of date, so check them against this file.
- `docs/adr/0014-scheduler-algorithm.md`: the scheduler decision.
- `.kiro/specs/SPEC_AUDIT.md`: the spec audit rows and assumptions (A-01 to A-38).
