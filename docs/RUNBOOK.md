# Runbook

**Status:** Deployed on 2026-11-25 under owner approval (task T-033). The Booth runs on Vercel, the worker and its support resources run in AWS account 8207, and Bedrock uses the API key from account 4226. The sections below record the live configuration and the checks that were run. Do not tear down the production resources; the teardown steps apply only to a throwaway smoke account.

## Topology

| Piece | Where | ADR |
|---|---|---|
| Booth (Next.js) | Vercel | 0003 |
| Worker (ffmpeg) | AWS Lambda container image | 0004 |
| Storage | S3 | 0003 |
| Data | DynamoDB on-demand | 0002 |
| Models | Amazon Bedrock (vision), Amazon Polly (Neural) | 0003 |
| Infra as code | AWS CDK in `infra/` | 0003 |

## Environment variables

Names only. These are in `.env.example`. Values live in `.env.local` (ignored), Vercel project settings, and AWS.

| Name | Meaning |
|---|---|
| `AWS_REGION` | Region for all AWS calls. Set it explicitly on Vercel, which otherwise sets the function region. The CSP builds the media bucket host from it |
| `AWS_ROLE_ARN` | Booth on Vercel only: the `BoothRoleArn` stack output. The Booth assumes it through Vercel OIDC (ADR 0003) |
| `BEDROCK_MODEL_ID` | Vision model id, read by the worker only (CDK context). Decision pending, task T-013 |
| `BEDROCK_CHEAP_MODEL_ID` | Named in docs only. No code path reads it (REQ-DRF-003). Development and public deployments set `BEDROCK_MODEL_ID` to the cheap model |
| `POLLY_VOICE_IDS` | Comma separated list of Neural voice ids. A cue is measured only when the list names a voice (Assumption A-12) |
| `S3_BUCKET` | Bucket for video, frames, exports |
| `DDB_TABLE` | DynamoDB table name |
| `INVITE_CODE` | Gate for generation endpoints, compared in constant time (REQ-SEC-026). At least 16 characters, or the invite form is off. Attempts are rate limited per address and per hour |
| `DAILY_GENERATION_CAP` | Maximum generations per UTC day, default 20 (Assumption A-15). This global ceiling is always enforced |
| `PER_SESSION_GENERATION_CAP` | Optional extra ceiling per session per UTC day. Unset leaves only the global cap. A session is a renewable cookie, so this mainly stops accidental exhaustion |
| `PER_ADDRESS_GENERATION_CAP` | Optional extra ceiling per trusted client address per UTC day. Unset leaves only the global cap. This is the abuse control that survives cookie rotation; the address comes from `x-vercel-forwarded-for`/`request.ip`, never a client-set header |
| `WORKER_FUNCTION_NAME` | Name of the Worker Lambda the Booth starts for an analysis run |

AWS access keys are not used. Vercel reaches AWS through an IAM role with OIDC federation (REQ-SEC-001, ADR 0003).

## Failed worker runs

An analysis run is an asynchronous invoke with no retry. When the worker fails or times out, the Booth stops treating the run as active once the liveness window (15 minutes, `RUN_LIVENESS_MS`) passes, so a new run can start, and the invoke event lands in the `WorkerFailureQueue` (SQS, kept 14 days). The event holds ids only. Read it in the SQS console to find the project, then check the worker logs in CloudWatch for that request.

Sessions, idempotency records and rate counters carry a `ttl` attribute. DynamoDB deletes them some time after it passes. Reads still check their own expiry, so a late delete changes nothing.

## Local analysis run (gate G1, demo bundle)

Runs the real pipeline on one clip without a bucket, a table or a Lambda. The object store is a folder and the project is kept in memory. It needs Node 22 and `ffmpeg` and `ffprobe` on `PATH`.

Fake run (no AWS, no cost). The drafter and the measurer are the fake adapters, and the report says so. Use it to check the stages and the timings of ffmpeg on your machine:

    npm run analysis:local -- --clip path/to/clip.mp4

Live run (calls Bedrock and Polly with your own credentials, can cost money). Set `AWS_REGION`, `BEDROCK_MODEL_ID` and `POLLY_VOICE_IDS` in the shell first, and sign in with your own profile. The script refuses without `--confirm-cost`:

    npm run analysis:local -- --clip path/to/clip.mp4 --live --confirm-cost

Output goes to `evidence/runs/<date>-local-run/` unless `--out` names another folder: `report.md` (mode, clip hash, per-stage state and time, counts), `report.json` and `analysis.json` (shots, cards, speech spans, cues and timeline, which is the seed of the demo bundle). The `objects/` folder holds keyframes and rendered audio, so keep it out of git. The report holds no cost figure. Read the cost from the AWS bill and record it in `docs/COST.md` with its source and date.

For gate G1 the clip is 60 to 90 seconds. Record the clip name, its source and licence, the date and the report. A fake run does not count as a G1 result.

## Deployed configuration (T-025 and T-033, closed 2026-11-25)

1. Bedrock is already configured through the account 4226 API key in the deployed Lambda environment. Do not enable Nova Lite in account 8207. The model id is recorded in the Lambda configuration and in `docs/GATE.md` (T-013 closed for the deployed path).
2. Create AWS Budgets alarms at $25 and $50 before anything else.
3. Run `npx cdk synth` in `infra/` and review the five templates. Synth needs no AWS credentials but does need owner values: set `WORKER_IMAGE_URI`, `BUDGET_ALERT_EMAIL` and `GITHUB_REPOSITORY`, then pass `-c BEDROCK_MODEL_ID=<id> -c POLLY_VOICE_IDS=<voice,voice>`. Missing values fail with a message that names the variable.
4. With maintainer approval, `cdk deploy` the stacks: S3, DynamoDB, Lambda container, Budgets, OIDC role.
5. Build and push the worker image. Test with a tiny clip.
6. Set environment variables in the Vercel project. Deploy the Booth.
7. Verify headers on the deployed URL with `curl -I` and save the output in `evidence/deploy/`.
8. Open the app logged out. Confirm demo mode works without sign-in (REQ-DEM-001).
9. Confirm the invite code and daily cap reject requests as designed.

### Live smoke checklist

Local emulator runs do not prove the deployed system works. Steps 1 to 8 were checked on the live deployment and the results are in [`evidence/gate/BROWSER-SWEEP.md`](../evidence/gate/BROWSER-SWEEP.md). Run the checklist again only in a throwaway account; stop when a step fails and save commands and outputs under `evidence/deploy/`. Step 9 applies to that throwaway account, never to the production deployment.

1. Record the account id, region, Bedrock model id, voice ids and the five stack outputs.
2. Confirm the Vercel OIDC role assumes with `aws sts get-caller-identity` from a preview deployment.
3. Upload one short clip through a presigned link and read it back before the 300 second expiry.
4. Start an analysis run. Check each of the eight stage records reaches `done` in DynamoDB.
5. Confirm one Bedrock draft and one Polly synthesis happened, with no `E_VISION_UNAVAILABLE`.
6. Approve one cue and export. Check the WebVTT cue and the pause sidecar against the clip.
7. Check CloudWatch for throttling, timeouts and function errors during the run.
8. Confirm the budget alarms exist and that no other resource was created.
9. Run the teardown steps below and confirm the account is empty of project resources.

The full suite passes under Node 22 and the live checklist has been exercised, but the project still calls itself pre-alpha. Gate G1 needs a person to approve cues and export with timings, G2 needs human ratings and G3 needs owner confirmation before the gates pass.

## Monitoring through judging (to 2027-01-29)

| Check | How often |
|---|---|
| Budget alarm emails | On arrival |
| Site opens logged out and demo loads | Weekly |
| Lambda error count | Weekly |
| Daily cap value | After any spike |

A Budgets alarm sends an email. It does not stop spend unless a budget action is configured, so a person must act on it.

If credit runs low, lower `DAILY_GENERATION_CAP` first. Turn the site off last.

## Rollback

| Problem | Action |
|---|---|
| Bad Booth release | Promote the previous Vercel deployment |
| Bad worker image | Point the Lambda function back to the previous image tag |
| Cost spike | Set `DAILY_GENERATION_CAP` to 0 and rotate `INVITE_CODE` |
| Suspected credential leak | Disable the OIDC role, rotate, review CloudTrail |

## Teardown (after 2027-01-29)

The judging period ends 2027-01-29 at 1:00 PM Pacific Time (`kiroween.md`, Judging Period; REQ-CST-006). Tear down after that. Keep the repository public and the README honest about the app being offline.

1. Export anything worth keeping to `evidence/`.
2. `cdk destroy` all stacks. Empty the S3 bucket first. Also delete the ECR repository images, CloudWatch log groups, the OIDC provider and role, and any Polly lexicons.
3. Delete the Vercel project or revert it to a static notice page.
4. Confirm in the AWS Billing console that no resources remain.
5. Record the date here.

Teardown date: not yet done.
