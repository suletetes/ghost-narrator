# @ghost-narrator/infra

AWS CDK (TypeScript) for Ghost Narrator.

Status: stacks are written, `cdk synth` works, and six stacks are deployed in `us-east-1` under owner approval (T-033, closed 2026-11-25): Storage, Data, Budgets, Worker, BoothAccess and Deploy. See `docs/deploy.md` and `docs/GATE.md`.

## Stacks

| Stack | What it creates | Requirement or decision |
| --- | --- | --- |
| `GhostNarratorStorage` | Private S3 bucket, versioned. All four public access blocks on, SSL enforced, SSE-S3 (S3-managed) encryption. Current versions of regenerable objects under `frames/`, `keyframes/`, `cache/` and `artifacts/` expire after 30 days; source video and exports under `projects/` and rendered cue audio under `audio/` never expire and last for the life of the project (A-17, decision D-010). Superseded versions of every prefix expire after 30 days, so versioning stays recoverable without unbounded cost. Incomplete multipart uploads are aborted after 1 day. Server access logs go to a separate private, encrypted bucket under `media-bucket-access-logs/`. SSE-S3 is deliberate: there is no key-policy or regulatory need for a customer-managed key (CMK), which would add cost and rotation work without protecting data that is already private and TLS-only. The output `MediaBucketName` holds the bucket name for the Booth `S3_BUCKET` setting. | A-17, REQ-SEC-001 |
| `GhostNarratorData` | DynamoDB table with a name CloudFormation generates (output `TableName`, the Booth `DDB_TABLE` setting), on-demand, string keys `pk` and `sk`, point-in-time recovery on, TTL on the `ttl` attribute (sessions, idempotency records and counters), retained on stack delete. | Matches `apps/booth/lib/repository/dynamo.ts` |
| `GhostNarratorWorker` | Container Lambda with a generated name (output `WorkerFunctionName`, the Booth `WORKER_FUNCTION_NAME` setting) (2048 MB, 900 s timeout, the Lambda maximum, x86_64, 2048 MB of `/tmp`). An async invoke is never retried: its event goes to the encrypted `WorkerFailureQueue` (SQS, 14 days), and a CloudWatch alarm on `ApproximateNumberOfMessagesVisible` emails `BUDGET_ALERT_EMAIL` when a message is left there. Reserved concurrency defaults to 2; `WORKER_RESERVED_CONCURRENCY` (1 to 100) overrides it and `none` opts out. Its image URI comes from `WORKER_IMAGE_URI`. Its own execution role can get and put objects under the worker prefixes, can list the media bucket with an `s3:prefix` condition (`s3:ListBucket`, so a missing key returns 404 and not 403; the role can only see key names under its own prefixes), can call `GetItem`, `PutItem` and `Query` on the table, can call Polly `SynthesizeSpeech` (the `POLLY_VOICE_IDS` allowlist is enforced in worker code, not IAM), can call Bedrock `InvokeModel` on the configured model and the explicit regions of its inference profile, and can send to the failure queue. When `BOOTH_ROLE_NAME` is set, that existing role may invoke this one function (`lambda:InvokeFunction`, no other action or function); this path is mutually exclusive with the Booth OIDC role path. | Planner decision 11. The timeout stays provisional until the G1 measurement (A-28). |
| `GhostNarratorBoothAccess` (optional) | Made when the context keys `VERCEL_TEAM_SLUG` and `VERCEL_PROJECT_NAME` are both set, and only when `BOOTH_ROLE_NAME` is not set: the two keys grant the same invoke permission by two paths, so setting both fails synth. Vercel OIDC provider (`https://oidc.vercel.com/<team>`) and `BoothRole`, trusted only by the production environment of that Vercel project, audience `sts.amazonaws.com`. The role has the Booth item actions on the table, get, put and delete under the Booth prefixes, prefix-scoped list on the bucket, and invoke on the worker function. Output `BoothRoleArn`, the Booth `AWS_ROLE_ARN` setting. | ADR 0003, REQ-SEC-001 |
| `GhostNarratorDeploy` | GitHub OIDC provider and one deploy role, only for runs on `main` in the repository named by `GITHUB_REPOSITORY`. Set `GITHUB_OIDC_PROVIDER_ARN` to import an existing provider instead of creating one (AWS allows only one per URL per account). The role may update the worker function code and push to the one ECR repository named in `WORKER_IMAGE_URI` (`ecr:GetAuthorizationToken` takes no resource, so it is on `*`). No access keys. | Least privilege |
| `GhostNarratorBudgets` | Two AWS Budgets monthly USD limits, 25 and 50. Each emails `BUDGET_ALERT_EMAIL` at 50, 80 and 100% of actual spend and at 100% forecast. The owner must confirm the email subscription in the AWS Budgets console after the first deploy. Budgets alert only: they do not stop or throttle resources, so they are not a hard cap. | Budgets at 25 and 50 USD |

## Required environment (names only)

| Name | Used for |
| --- | --- |
| `WORKER_IMAGE_URI` | Image URI for the worker Lambda. The image is built and pushed outside CDK. |
| `BUDGET_ALERT_EMAIL` | Budget alert recipient. |
| `GITHUB_REPOSITORY` | Repository allowed to assume the deploy role, as `owner/name`. Read from the environment, not from context. |

CDK context keys (no defaults; pass with `-c` at synth time):

| Key | Use |
|---|---|
| `BEDROCK_MODEL_ID` | Model id the worker calls. Set as `BEDROCK_MODEL_ID` on the worker function. A geography prefix such as `us.` names a cross-region inference profile; its base model is granted in the explicit regions of that geography, and an unknown geography fails synth rather than granting a wildcard region. |
| `POLLY_VOICE_IDS` | Comma separated Neural voice ids. Set as `POLLY_VOICE_IDS` on the worker function. The allowlist is enforced in worker code, not in IAM. |
| `STAGE` (optional) | `local` or `production`. Unset means `production`, so a plaintext origin cannot reach a deployed CORS rule by default. |
| `BOOTH_ORIGINS` (optional) | Comma separated origins of the Booth, for example `https://booth.example.com`. When set, the media bucket gets one CORS rule: methods `PUT`, `GET` and `HEAD`, allowed headers `Content-Type` and `Range`, exposed headers `ETag`, `Content-Range` and `Accept-Ranges`, max age 3000 seconds. When unset, no rule is made. Each origin must be `https`, with no path and no wildcard. `http://localhost` is allowed only when `STAGE=local`; plaintext http is rejected in any deployed stage. |
| `BOOTH_ROLE_NAME` (optional) | Name of the existing IAM role the Booth runs as. The Booth grant is made only when this is set. The role is not created here, because its OIDC trust belongs to the Booth host (ADR 0003). Do not set it together with `VERCEL_TEAM_SLUG` and `VERCEL_PROJECT_NAME`. |
| `WORKER_RESERVED_CONCURRENCY` (optional) | Whole number from 1 to 100, default `2`. Set `none` to opt out when the account's Lambda concurrency limit is too small to reserve any. |
| `BEDROCK_INFERENCE_REGIONS` (optional) | Comma separated AWS region names, for example `us-east-1,us-west-2`. Overrides the documented destination regions when the account's cross-region inference profile uses a different set. |
| `GITHUB_OIDC_PROVIDER_ARN` (optional) | ARN of an existing GitHub OIDC provider to import instead of creating one. Use it when the account already has a provider for `https://token.actions.githubusercontent.com`. |

`buildApp` in `src/app.ts` reads these through `readConfig` in `src/config.ts`. A missing or malformed value stops the synth and names the variable, never its value. The worker context keys `BEDROCK_MODEL_ID` and `POLLY_VOICE_IDS` are read in the same way with `readWorkerContext`, and a missing key stops the synth and names the key.

## Commands

Run from `infra/`. No AWS credentials are needed for synth.

    npx cdk synth

Only `cdk synth` and the template tests (`npm test -- infra`) run in this repository. Deploy and bootstrap were run by the maintainer on 2026-11-25 with approval (T-033); six stacks are live in `us-east-1`, account 8207.

## Open items

| Item | Status | Owner |
| --- | --- | --- |
| Deploy to AWS | Done 2026-11-25 (T-033 closed). Six stacks live in `us-east-1`, account 8207. | Maintainer |
| The Booth production origin for `BOOTH_ORIGINS` | Set to `https://ghost-narrator.vercel.app`. Browser upload and presigned links verified live; see `evidence/gate/BROWSER-SWEEP.md`. | Owner, closed |
| An existing GitHub OIDC provider in the account | Resolved during the 2026-11-25 deploy. The Vercel OIDC federation path is live. | Owner, closed |
| Budget alert email and the budget amounts | Set by the owner. The 25 and 50 USD amounts come from the spec. After the first deploy, confirm the email subscription in the AWS Budgets console; until then AWS sends no alerts. Budgets alert but do not hard-cap spend. | Owner |
| Cross-stack reference strength | `cdk synth` prints a warning that the default is strong. The setting is not changed. | Coder, later |

## Diagrams

The diagrams are SVG files in `docs/diagrams/svg/`. Each image links to its SVG for full resolution. Open the SVG in a browser and click a box, or focus it and press Enter, to highlight its connections.

### CDK stacks

[![CDK stacks and what each one creates](../docs/diagrams/svg/09-infra-stacks.svg)](../docs/diagrams/svg/09-infra-stacks.svg)

[SVG](../docs/diagrams/svg/09-infra-stacks.svg)

Six stacks, all built from `infra/src/app.ts`. The storage stack has the private bucket, its lifecycle rules and the optional CORS rule. The data stack has the table. The worker stack has the container Lambda and its role. The booth access stack holds the Vercel OIDC provider and role. The deploy stack has the GitHub OIDC trust and a role that may only update the worker code for pushes to main. The budgets stack has two monthly alerts.

Synth needs no AWS credentials. Table and function names are generated, and their names are stack outputs for the Booth settings.

### Worker and Booth permissions

[![Worker and Booth permissions (least privilege)](../docs/diagrams/svg/03-worker-permissions.svg)](../docs/diagrams/svg/03-worker-permissions.svg)

[SVG](../docs/diagrams/svg/03-worker-permissions.svg)

The worker execution role has six grants and nothing else: S3 get and put on its own prefixes, S3 list on the media bucket (so a missing key returns 404, not 403), DynamoDB GetItem, PutItem and Query on the app table, Polly SynthesizeSpeech, Bedrock InvokeModel on the configured model, and `sqs:SendMessage` on `WorkerFailureQueue`.

The Booth role may invoke the worker function and no other function, and only when the owner sets BOOTH_ROLE_NAME. The worker refuses unknown event kinds, because IAM cannot limit an invoke to one event kind.

