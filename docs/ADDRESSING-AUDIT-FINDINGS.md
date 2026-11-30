# Addressing every audit finding

**Date:** 2026-11-30. **Submission deadline:** 2026-12-04 14:00 PT. Full audit: see `evidence/gate/BROWSER-SWEEP.md`, `docs/GATE.md`, `docs/COST.md`, `docs/SECURITY-MODEL.md`. This page maps every finding from the aggressive audit to its status and exact action. No secret values are printed here.

Status keys: **FIXED** (changed and verified this session), **READY** (safe change committed; needs a redeploy/re-run to take effect in production), **YOU** (needs your account or a human; cannot be done from code), **GATE** (human gate evidence), **VERIFIED** (already true; confirmed).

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

1. Note `clipMinutes` for the G1 clip (e.g. 80 s = 1.333 min).
2. **Account 8207 (infra):** read-only Cost Explorer query you can run with your account key:
   ```bash
   aws ce get-cost-and-usage \
     --time-period Start=RUN_DATE,End=NEXT_DAY \
     --granularity DAILY --metrics UnblendedCost \
     --group-by Type=DIMENSION,Key=SERVICE --output json
   ```
   Sum Lambda + S3 + DynamoDB + Polly + ECR + data transfer. (Measured ~$0 here.)
3. **Account 4226 (Bedrock):** Cost Explorer, service `Amazon Bedrock`, `us-east-1`, same dates. If $0 on free tier, say so with source. Otherwise read total USD. (You cannot read this bill with the Bedrock-only key.)
4. **Optional precise recompute:** capture per-run Bedrock `usage.inputTokens` + `usage.outputTokens` (the Converse response already returns them; G5 recorded 538 + 12). Bedrock cost = `(sumInput x $0.06 + sumOutput x $0.24) / 1,000,000`. Add infra + Bedrock, then `costPerVideoMinute = total / clipMinutes`.
5. **Record** in `evidence/gate/g6/report.md` with all inputs + sources + date; fill `docs/COST.md`; set `docs/GATE.md` G6. **G6 does not block the build decision but must still be written down.**

---

## C. Spend safety (Medium)

| # | Finding | Status | Exact action | Verify |
|---|---|---|---|---|
| C1 | **Budgets are alert-only; no hard cap.** $50 doesn't stop spend. | **YOU (recommended)** | Either (a) documented response SLA, or (b) add a hard cap. Recommended safe automation: a budget action on `Budgets:Notify` to an SNS topic that runs a small Lambda calling `lambda:PutFunctionConcurrency` with 0 / revoking invoke, or set `DAILY_GENERATION_CAP=0`. **Do NOT auto-disable prod blindly.** | Current brakes to rely on now: `DAILY_GENERATION_CAP`, budgets, account credits. Budgets email must be confirmed (C3). |
| C2 | `WORKER_RESERVED_CONCURRENCY=none` in production; no per-minute brake. | **YOU; cannot safely re-enable** | The live account has a **new-account unreserved-concurrency floor of 10**; reserving 2 would drop unreserved to 8 and fail deploy. That is why it is `none`. Keep it; rely on `DAILY_GENERATION_CAP` + budgets. Re-enable a modest reservation **only after** AWS raises the account limit. | After any AWS limit increase, set `WORKER_RESERVED_CONCURRENCY=2`, redeploy `GhostNarratorWorker`, verify `cdk deploy` succeeds. |
| C3 | `WorkerFailureAlarm` needs **SNS email confirmed**, or failures are silent; queue has no consumer. | **YOU** | AWS Console, Amazon SNS, **Subscriptions**, find `BUDGET_ALERT_EMAIL`, click **Confirm subscription** in the email. Same for the two budget notifications. | Trigger a test failure; confirm an email arrives. Optionally add a queue consumer. |
| C4 | **Daily cap** default. | **VERIFIED** | `DAILY_GENERATION_CAP` default **20**; always enforced; `E_RATE_LIMITED` + `Retry-After`. | Lower it if credits run low; runbook says lower cap first. |

---

## D. Infrastructure hardening (Medium / Low)

| # | Finding | Status | Exact action | Verify |
|---|---|---|---|---|
| D1 | **FFMPEG_IMAGE `@sha256:` pin** only checked at deploy. | **VERIFIED** | It IS CI-enforced in `.github/workflows/deploy-worker.yml` (`case ... *@sha256:* ... exit 1`) before any build. The infra audit's "not enforced" was a false negative. | `FFMPEG_IMAGE` repo variable must be `name@sha256:...`. Base `public.ecr.aws/lambda/nodejs:22` + static ffmpeg 7.0.2; not musl-Alpine (fixed `E_FFMPEG`). |
| D2 | **`.kiro/steering/aws.md`** reported missing. | **VERIFIED** | It exists, tracked, content correct. `npm run kiro:check` passes. | - |
| D3 | **Bedrock in-region ARN** `foundation-model/${modelId}`. | **READY** | Applied `baseModelId(props.modelId)`. Safe no-op today (`amazon.nova-lite-v1:0` is not a profile); protects against a cross-region id. | **Redeploy:** `cd infra && npx cdk deploy GhostNarratorWorker` (after C1/A1); infra tests (76) + `cdk synth` pass now; then one live Bedrock call. Nothing changed in production until redeploy. |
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
