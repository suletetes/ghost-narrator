# Addressing every audit finding

**Date:** 2026-11-30; updated 2026-12-01. **Submission deadline:** 2026-12-04 14:00 PT. Full audit: see `evidence/gate/BROWSER-SWEEP.md`, `docs/GATE.md`, `docs/COST.md`, `docs/SECURITY-MODEL.md`. This page maps every finding from the aggressive audit to its status and exact action. No secret values are printed here.

Status keys: **FIXED** (changed and verified this session), **READY** (safe change committed; needs a redeploy/re-run to take effect in production), **YOU** (needs your account or a human; cannot be done from code), **GATE** (human gate evidence), **VERIFIED** (already true; confirmed).

## Best options (research + code, 2026-12-01)

| Issue | Best option | Why |
|---|---|---|
| Budget hard cap | `scripts/cost-kill-switch.mjs --stop --confirm` (manual, reversible DAILY_GENERATION_CAP=0 + Booth redeploy). Keep budgets as alerts. | Automatic Budgets -> SNS -> Lambda cannot set reserved concurrency here (C2); a manual cap is fast, safe and testable before the deadline. |
| Worker concurrency | Keep `none`. Do not request a quota increase before submission. | Live `get-account-settings`: 10 total / 10 unreserved. AWS requires 10 unreserved; reserving any fails. Quota L-B99A9384 is adjustable later. |
| Failure alarm silence | One `aws sns subscribe` + click the confirmation email. | The topic and alarm action exist; only the subscription is missing. One console action fixes silent failures. |
| G6 cost | Token-based: worker logs `BEDROCK_USAGE`, then `scripts/g6-cost.mjs` computes cost from a measured run. Bill alternative only if you read account 4226. | Research: Bedrock API keys are scoped to Bedrock, cannot read Cost Explorer. Token usage is now emitted locally and costs ~$0.06/$0.24 per 1M verified. |
| Bedrock ARN | Bundle `cdk deploy GhostNarratorWorker` with the worker image redeploy in one window. | The code change is safe but inert until redeploy; one window avoids two production changes. |

---

## A. Two hard submission blockers (you must do these; 4 days left)

| # | Finding | Status | Exact action | Verify |
|---|---|---|---|---|
| A1 | GitHub repo `suletetes/ghost-narrator` is **private**; logged-out web + API return 404. Hard requirement: public repo + visible MIT + `/.kiro`. | **YOU** | GitHub repo Settings, Danger Zone, **Change visibility, Make public**. | `git ls-remote https://github.com/suletetes/ghost-narrator` (no creds) works; `github.com/suletetes/ghost-narrator` returns 200 logged out; MIT shows in About; `.kiro/` is visible; `npm run kiro:check` passes. Confirm no secrets in the now-public repo (re-run secret scans). |
| A2 | **No public YouTube demo under 3 minutes.** `devpost-answers.txt:80` still says `[add public YouTube URL before submitting]`. | **YOU** | Record a <3:00 end-to-end demo (upload clip, 8 stages, approve one cue, scheduler placement, export WebVTT + sidecar + optional audio mix; plan `docs/DEMO-SCRIPT.md`). Upload **public** to YouTube, no third-party music/trademarks. | Paste the URL into `devpost-answers.txt` (video field) and the Devpost form; open in incognito; confirm <3:00, public, no restrictions. |

Everything else in the hard-requirements list is **VERIFIED** and ready once A1/A2 are done (see `docs/KIROWEEN-2026-COMPLIANCE.md`).

---

## B. Cost (G6)

| # | Finding | Status | Exact action | Verify |
|---|---|---|---|---|
| B1 | G6 cost-per-video-minute **unmeasured**. | **YOU + ready** | See runbook in section B1.1. | A written number with its inputs in `evidence/gate/g6/report.md`; `docs/COST.md` blank row filled; `docs/GATE.md` G6 cell set. |
| B2 | **Model-name mismatch:** `docs/COST.md` priced **Nova 2 Lite** ($0.33/$2.75) but the worker calls **`amazon.nova-lite-v1:0` = Amazon Nova Lite v1**. | **FIXED** | Added verified Nova Lite v1 rows and a note that Nova-2-Lite worked totals are not the worker cost. | `docs/COST.md`. |
| B3 | **Correct price confirmed:** Nova Lite v1 in us-east-1 = **$0.06 / 1M input**, **$0.24 / 1M output**. | **VERIFIED** | Official AWS Price List Bulk API, model "Nova Lite", retrieved 2026-11-30; matches `evidence/gate/g5/RUN-LOG.md`. | Re-fetch before submission (prices change). |
| B4 | **Infrastructure account 8207 cost ~$0.** | **VERIFIED** | `aws ce get-cost-and-usage` for 2026-11-24..12-01 returned $0 (free tier / credits; `Estimated=true`). | Re-check your bill. |
| B5 | **Bedrock is account 4226**, separate bill. | **YOU** | Cannot be read with the 8207 key or a Bedrock-only key. | Read account 4226 Cost Explorer, service Amazon Bedrock, us-east-1, run date; add to B1. |

### B1.1 G6 runbook (measured number)

1. **Best option (code + research, no billing access needed):** the worker now logs one structured
   line per Converse call: `BEDROCK_USAGE model=<id> input=<n> output=<n> total=<n>` in
   `worker/src/drafter/bedrock.ts`. Research confirmed a Bedrock API key is scoped to Bedrock calls,
   so it cannot read Cost Explorer. The only reliable account-4226 number without that bill is the
   sum of token usage from a measured run.
2. **Apply the code change to production:** rebuild and push the worker image
   (`gh workflow run deploy-worker.yml` on `main` with `FFMPEG_IMAGE` pinned by digest), then run
   one measured G1 clip. Nothing changes in production until this redeploy.
3. **Sum the run's token usage** from CloudWatch Logs Insights on the worker log group:
   ```
   fields @timestamp, @message
   | filter @message like /BEDROCK_USAGE/
   | parse @message /BEDROCK_USAGE input=(?<in>\d+) output=(?<out>\d+)/
   | stats sum(in) as inputTokens, sum(out) as outputTokens
   ```
   The script can do this directly:
   `node scripts/g6-cost.mjs --cloudwatch-log <log-group> --since <iso> --until <iso> --minutes <clipMinutes>`.
4. **If you prefer the bill instead:** account 8207 (infra) is measured ~$0 with read-only
   `aws ce get-cost-and-usage --time-period Start=RUN_DATE,End=NEXT_DAY --granularity DAILY --metrics UnblendedCost --group-by Type=DIMENSION,Key=SERVICE --output json`.
   Account 4226 (Bedrock) must be read by you in Cost Explorer; a Bedrock-only key cannot.
5. **Compute:** `node scripts/g6-cost.mjs --input <tokens> --output <tokens> --minutes <clipMinutes> [--infra <usd>]`.
   It uses the verified Nova Lite v1 prices in `docs/COST.md` and prints the full JSON with inputs.
6. **Record** in `evidence/gate/g6/report.md` with all inputs + sources + date; fill `docs/COST.md`;
   set `docs/GATE.md` G6. **G6 does not block the build decision but must still be written down.**

---

## C. Spend safety (Medium)

| # | Finding | Status | Exact action | Verify |
|---|---|---|---|---|
| C1 | **Budgets are alert-only; no hard cap.** $50 doesn't stop spend. Budgets exist with email subscribers but are not a cap. | **BEST OPTION: manual kill switch (code ready)** | Do **not** add an automatic budget action that disables prod before the deadline. The fastest reversible cap is `scripts/cost-kill-switch.mjs`: `node scripts/cost-kill-switch.mjs --stop --confirm` sets Production `DAILY_GENERATION_CAP=0` and redeploys, stopping paid generation while read-only pages and `/demo` stay live. Restore with `--restore --confirm`. The value is passed on stdin, never printed. A true automatic hard cap (Budgets -> SNS -> Lambda) can be added later, but SNS -> Lambda cannot set reserved concurrency on this account (C2). | Run `--stop --confirm`, then a logged-out GET of the app plus one POST that returns `E_RATE_LIMITED`. Then `--restore --confirm`. |
| C2 | `WORKER_RESERVED_CONCURRENCY=none` in production; no per-minute brake. | **VERIFIED; keep as-is** | Live check: `aws lambda get-account-settings` returns `ConcurrentExecutions: 10` and `UnreservedConcurrentExecutions: 10`; quota `L-B99A9384` is 10 and adjustable. AWS requires at least 10 unreserved, so reserving any would fail. **Best option: do not request an increase before submission** (it raises spend risk and takes time). Keep `none`, rely on `DAILY_GENERATION_CAP` (C1 kill switch) + budgets. | Later, if AWS raises the quota, `aws service-quotas request-quota-increase --service-code lambda --quota-code L-B99A9384 --desired-value 100`, wait for approval, then set `WORKER_RESERVED_CONCURRENCY=2` and redeploy. |
| C3 | `WorkerFailureAlarm` needs **SNS email confirmed**, or failures are silent. | **YOU (one console action)** | Live check: the alarm has an SNS action to topic `GhostNarratorWorker-WorkerFailureTopic...`, but `aws sns list-subscriptions` shows **zero subscriptions**, so alerts go nowhere. Best option: subscribe once with your CLI then confirm from the email: `aws sns subscribe --topic-arn <topic-arn> --protocol email --notification-endpoint <your-email>`; open the confirmation email and click **Confirm subscription**. The two budgets already have email subscribers (`sulea841@gmail.com`); confirm those emails too if AWS sent a confirmation. | `aws sns list-subscriptions` shows the endpoint with `SubscriptionConfirmed: true`; trigger a test failure and confirm an email arrives. |
| C4 | **Daily cap** default. | **VERIFIED** | `DAILY_GENERATION_CAP` default **20**; always enforced; `E_RATE_LIMITED` + `Retry-After`. | Lower it if credits run low; runbook says lower cap first. |

---

## D. Infrastructure hardening (Medium / Low)

| # | Finding | Status | Exact action | Verify |
|---|---|---|---|---|
| D1 | **FFMPEG_IMAGE `@sha256:` pin** only checked at deploy. | **VERIFIED** | It IS CI-enforced in `.github/workflows/deploy-worker.yml` (`case ... *@sha256:* ... exit 1`) before any build. The infra audit's "not enforced" was a false negative. | `FFMPEG_IMAGE` repo variable must be `name@sha256:...`. Base `public.ecr.aws/lambda/nodejs:22` + static ffmpeg 7.0.2; not musl-Alpine (fixed `E_FFMPEG`). |
| D2 | **`.kiro/steering/aws.md`** reported missing. | **VERIFIED** | It exists, tracked, content correct. `npm run kiro:check` passes. | - |
| D3 | **Bedrock in-region ARN** `foundation-model/${modelId}`. | **READY; best option: bundle into one redeploy** | Applied `baseModelId(props.modelId)` (no-op for `amazon.nova-lite-v1:0`, protects a cross-region profile id). Infra tests (76) and `cdk synth` pass locally. **Best option:** do this single redeploy once, together with the G6 worker image in B1.1, so AWS changes happen in one window: `cd infra && npx cdk deploy GhostNarratorWorker`, then `gh workflow run deploy-worker.yml` (digest-pinned). Verify with one live Bedrock call. Nothing changes in production until you run these. | `aws lambda get-function-configuration` shows the new image digest; one live analysis returns 200 and logs `BEDROCK_USAGE`. |
| D4 | Account 8207 key is **long-lived `AdministratorAccess`**. | **YOU (accepted)** | Not in repo/chat. Rotate periodically; prefer OIDC/short-lived; least-privilege role instead of admin where possible. | CI/deploy already use GitHub + Vercel OIDC with no stored keys; consider revoking the key's admin scope. |
| D5 | Budgets stack created budgets + emails. | **VERIFIED** | Two monthly $25/$50 USD budgets, 50/80/100% actual + 100% forecast. | Confirm email subs (C3). |

---

## E. Supply chain (Medium / Low)

| # | Finding | Status | Exact action | Verify |
|---|---|---|---|---|
| E1 | **No Python lock file** for Moto. | **FIXED** | Committed `scripts/requirements-test.txt` (full transitive lock, `moto[server]==5.2.5`, generated with `uv pip compile`); `scripts/requirements-test.in`; CI installs `pip install -r`. | `python3 -m pip install -r scripts/requirements-test.txt`; `moto==5.2.5` version check in `scripts/moto-test-server.py` still enforces. |
| E2 | `npm audit` / minimatch. | **VERIFIED** | `npm audit --omit=dev --audit-level=high` = **0**. minimatch root override `^11.0.8` (11.0.8) + aws-cdk-lib bundled 11.0.9, both patched. `package-lock.json` committed + consistent; `npm ci`. | Re-check on `aws-cdk-lib` upgrades; Dependabot on. |
| E3 | **Caret ranges on AWS SDK** (`^3.1168/^3.1169`). | **RECOMMENDED** | `npm ci` + lock already reproducible. For strictness pin exact versions; Dependabot handles bumps. Low risk; **not applied** to avoid lock churn. | `npm install @aws-sdk/...@3.1169.0 --save-exact`; re-run `npm ci` + tests. |
| E4 | **CODEOWNERS not enforced**; no pre-commit; third-party `aws-actions/*`. | **PARTIAL** | **FIXED:** dependency-free `.githooks/pre-commit` + `prepare` (`git config core.hooksPath .githooks`); runs style + kiro. **YOU:** enable GitHub branch protection requiring CODEOWNERS review. `aws-actions/*` already SHA-pinned + `id-token:write` + OIDC; Dependabot `github-actions` on; re-verify SHAs on bumps. | `npm install` runs `prepare`; commit triggers hook; branch protection UI. |

---

## F. Correctness, tests, security (verified; nothing to fix)

| Area | Status | Evidence |
|---|---|---|
| **Scheduler** | VERIFIED | Deterministic exact DP (algorithm 2); every approved cue placed OR labeled (unplaced + reason / extended pause); no overlap with speech/other cues/read-aloud title cards; P1/P2/P7 at 10,000; **P4 passes** (count property; speech-span regression case; ADR 0014); G4. |
| **WebVTT + lifecycle** | VERIFIED | `kind="descriptions"`, correct timestamps, escaping; draft -> approved/rejected/edit/extend/restore; version + idempotency; `measuredHash` anti-stale; transition schema `.strict()`, no `actor`. |
| **Worker pipeline** | VERIFIED | 8 stages; failed stage leaves project unchanged; cancel clean; no async retry -> SQS; Bedrock **bare-JSON + fence unwrap + strict Zod**, malformed rejected; Polly measured, `POLLY_VOICE_IDS`; `E_FFMPEG`/`E_VISION_INVALID`/`E_RUN_TIMEOUT`. |
| **Booth API** | VERIFIED | Uniform `{error:{code,message,correlationId}}`; zod `.strict()` + byte limits; validate-before-quota; `requireDescriber`; visitor read-only published; rate limits; 500 MB + content-type; 300 s presigned. |
| **Security** | VERIFIED | No secrets in tree or 915 commits; `AWS.txt`/`.env*` gitignored; HSTS/CSP-nonce/`nosniff`/`DENY`/Referrer-Policy; CSP report; no XSS/CSV-injection; least-privilege IAM; Vercel OIDC; GitHub OIDC; invite rate limits; `__Host-` cookie + rotation. |
| **Tests/CI** | VERIFIED | **1735 passed / 63 skipped / 164 files**; typecheck strict; lint; format; style; links; specs; kiro; tokens; contrast; CDK synth; build; Moto; property 10k. |

---

## G. Human-gated items (you or a person; not code)

**Submission:** A1 public repo; A2 YouTube video; judge invite code in private Devpost field (`gn-...`, **not** in repo); Frankenstein; placeholders `devpost-answers.txt` (video/social/blog URLs; 2025-registration Y/N); optional prizes Social Blitz / Bonus Blog / others. **`docs/devto-blog-post.md` and `docs/BLOG-DELIVERY.md` are UNTRACKED** - publish the post; paste URL.

**Gates (`docs/GATE.md`; details `decision.md`):**

| Gate | Status | Action |
|---|---|---|
| G1 | partial (live evidence) | A **person** approves cues + exports WebVTT with timings under 5 min on a 60-90 s clip; save; Pass. |
| G2 | not passed | A **person** rates >=20 cues from a **real clip** (`usable`/`needs edit`/`wrong`; >=60% usable; <=15% wrong); `evidence/gate/g2/ratings.csv`. Agent review / `scripts/run-eval.mjs` does not count. |
| G3 | partial (8/8 measured) | **Owner** confirms the 8 title cards; `evidence/gate/g3/owner-confirmation.md`; Pass. |
| G4 | PASS | - |
| G5 | partial | **Owner** confirms the account is yours (recorded call is account-redacted); Pass. |
| G6 | open | See **Section B1.1**. |
| G7 | open | **Send** 3 messages to blind/low-vision contacts; `evidence/gate/g7/`; replies optional. |
| Build | blank | Fill `docs/GATE.md` result summary (G1-G5 -> build; else fallback "The Ferryman"). |

**Not tested / not claimed (not blockers, but honest):** screen reader; full Tab order; 200% zoom; real spoken dialogue; non-synthetic production footage; literal 500 MB upload; daily-cap exhaustion; rollback/teardown; CI run result on the public repo; no WCAG conformance claim.

---

## H. What this session fixed (committed)

1. Prettier formatting on `apps/booth/app/about/page.tsx` + `worker/test/json-fence.test.ts`. (`bb13622`)
2. `infra`: `baseModelId(props.modelId)`. (`44c3655`)
3. Supply chain: `scripts/requirements-test.txt` + `.in` + CI. (`44c3655`)
4. `.githooks/pre-commit` + `prepare`. (`44c3655`)
5. G6/COST: verified Nova Lite v1 price + model-mismatch correction + account-8207 ~$0. (`44c3655`)
6. Corrected earlier **P4 drift** + deployment-status drift + broken public link + secret-ignoring + G5 wording + dangling refs. (`5c3e92a`, `02794f1`, `bb5055d`, `02794f1`)
7. `AWS.txt`, `.env*`, `AWS_*.txt` ignored; `.kiro` tracked.

**NOT applied (needs your approval / redeploy):** C1 budget hard-cap, C2 concurrency re-enable, C3 SNS confirm, D3 CDK redeploy of `GhostNarratorWorker`, D4 key rotation, E3 SDK exact pins, GitHub branch protection, public repo, video.

---

## I. Redeploy checklist (when ready; you approve)

```bash
# Node 22 on PATH. Build/test first:
npm ci && npm run typecheck && npm test && npm run style:check && npm run links:check && npm run spec:check && npm run format:check

# Re-verify infra (no AWS calls):
cd infra
npx cdk synth --quiet --no-lookups \
  -c BEDROCK_MODEL_ID=amazon.nova-lite-v1:0 -c POLLY_VOICE_IDS=Joanna \
  -c VERCEL_TEAM_SLUG=<team> -c VERCEL_PROJECT_NAME=<project>
# (WORKER_IMAGE_URI pinned by digest, BUDGET_ALERT_EMAIL, GITHUB_REPOSITORY set in env)

# Apply ONLY after approval:
npx cdk deploy GhostNarratorWorker            # D3 baseModelId; C1/C2 need extra changes you approve
```

Verify afterwards: `aws lambda get-function-configuration --function-name <fn>`; one live Bedrock Converse 200; `curl -I https://ghost-narrator.vercel.app` headers; `evidence/gate/BROWSER-SWEEP.md` smoke checklist (`docs/RUNBOOK.md`).

---

## J. Pre-submission (4 days) checklist

1. **A1** public repo + MIT + `/.kiro`. 2. **A2** YouTube <3 min + URL. 3. G6 recorded. 4. G1/G2/G3/G5/G7 + build decision. 5. Confirm SNS (C3). 6. Fill `devpost-answers.txt` placeholders; private invite field. 7. Re-run `npm test`, `style/links/spec/kiro/format`, `cdk synth`, verify app logged out. 8. **Submit before 2026-12-04 14:00 PT.**
