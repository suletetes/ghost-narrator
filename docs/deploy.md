# Deploy

**Status: deployed 2026-11-25 with the maintainer's approval (`.kiro/steering/aws.md`, rule 4, owner item T-033 closed).** The Booth is at `https://ghost-narrator.vercel.app`; six CDK stacks and the worker image are in `us-east-1`, account 8207. Bedrock uses the account 4226 API key in the Lambda environment. G6 cost is still unmeasured, so step 2 below was recorded as an open item rather than a blocker. Verification is in `evidence/gate/BROWSER-SWEEP.md`. This file does not start a new deploy.

This file covers two targets: the Booth (Next.js app, Vercel) and the AWS stacks (CDK, GitHub OIDC). Costs are in [COST.md](COST.md). Environment names are in [`.env.example`](../.env.example). Values never go into the repository.

## Before any deploy

1. The maintainer approves the deploy in writing. Record the approval in `docs/GATE.md` or in the release notes.
2. The gate results and the cost controls in [COST.md](COST.md) are recorded. The G6 cost figure and decision D-012 are owner items, so they must be recorded before the approval.
3. `npm run typecheck`, `npm test` and `npm --workspace @ghost-narrator/booth run build` exit 0 on the commit to deploy.
4. An AWS account and a Vercel account exist. Nothing here creates them.

## Part 1: Booth on Vercel

The Booth reads and writes AWS through its server routes. It gets short-lived AWS credentials through Vercel OIDC federation: Vercel signs a token for each function call, and the Booth exchanges it for the `BoothRole` from the `GhostNarratorBoothAccess` stack (ADR 0003, `apps/booth/lib/aws.ts`). No access key exists anywhere. Deploy Part 2 first, so the role exists.

1. Create a Vercel project from the GitHub repository. Set the root directory to `apps/booth`. Vercel reads the Node version from `.nvmrc` (22).
2. In the Vercel project settings, turn on OIDC Federation with the Team issuer mode. Note the team slug and the project name. Part 2 needs both.
3. Set these environment variables in the Vercel project settings, for the Production environment. Use the names from `.env.example`:
   - `AWS_ROLE_ARN`: the `BoothRoleArn` output of the `GhostNarratorBoothAccess` stack.
   - `AWS_REGION`: the region of the stacks. Set it explicitly. Vercel otherwise sets it to the region of the function, which can differ, and the CSP builds the media bucket host from it.
   - `POLLY_VOICE_IDS`
   - `S3_BUCKET`, `DDB_TABLE`, `WORKER_FUNCTION_NAME`
   - `INVITE_CODE` (at least 16 characters, from a password generator; a shorter code turns the invite form off), `DAILY_GENERATION_CAP`
   The Booth does not call Bedrock, so it needs no `BEDROCK_MODEL_ID`. The worker gets the model id from the CDK context.
4. Deploy the production branch. Do not enable preview deployments for the public URL until the owner approves them. The role trusts only the `production` environment, so a preview deployment gets no AWS access.
5. Check the response headers on the deployed URL. The Content-Security-Policy is set per request by `apps/booth/proxy.ts`, with a fresh nonce for scripts (`apps/booth/next.config.ts` leaves it out on purpose). `connect-src` and `media-src` must name the media bucket host (`https://<S3_BUCKET>.s3.<AWS_REGION>.amazonaws.com`). Record the output of `curl -I <url>` in `evidence/deploy/`, with the URL redacted if it is private.

## Part 2: AWS stacks with CDK

The stacks are in `infra/`. Their contents and open items are in [infra/README.md](../infra/README.md).

Before any command that calls AWS:

1. Confirm the target account and region with the maintainer. Do not reuse credentials from another project.
2. Check whether the account already has a GitHub OIDC provider for `https://token.actions.githubusercontent.com`. CDK creates one by default; if one exists, pass its ARN as `-c GITHUB_OIDC_PROVIDER_ARN=<arn>` so the deploy imports it instead. A second provider with the same URL fails at deploy.

Steps, run from `infra/` by the maintainer:

1. Set the required names, with values from the maintainer: `WORKER_IMAGE_URI`, `BUDGET_ALERT_EMAIL`, `GITHUB_REPOSITORY`. Pass the worker context with the synth command: `-c BEDROCK_MODEL_ID=<model id>` and `-c POLLY_VOICE_IDS=<comma separated voice ids>`. Synth fails and names the key when either one is missing. No default is used. Also pass `-c BOOTH_ORIGINS=<the Booth production origin>` so browser uploads to the media bucket work. Without it the bucket has no CORS rule. Origins must be https when `STAGE=production` (the default); `http://localhost` origins are accepted only with `-c STAGE=local`. Pass `-c VERCEL_TEAM_SLUG=<team slug> -c VERCEL_PROJECT_NAME=<project name>` to make the Booth OIDC role (`GhostNarratorBoothAccess` stack). Without both, that stack is not made. Do not combine that with `BOOTH_ROLE_NAME`; synth refuses both paths at once. `WORKER_RESERVED_CONCURRENCY` defaults to 2, which caps parallel 900 s worker runs; pass a number from 1 to 100 to change it, or `none`/`off`/`unlimited` to reserve nothing on a new account with a low concurrency limit. For Bedrock models outside the known geography prefixes, pass `-c BEDROCK_INFERENCE_REGIONS=<comma separated regions>` so synth can grant explicit region ARNs instead of failing closed.
2. Run `npx cdk synth` and read the templates in `infra/cdk.out/`. Synth needs no AWS credentials. CI runs the same synth with test values.
3. Bootstrap the account once with `npx cdk bootstrap aws://<account>/<region>`. This creates CDK's own bootstrap resources.
4. Build and push the worker image from `worker/Dockerfile` to the registry, then set `WORKER_IMAGE_URI` to that image URI. Before the build, check by hand that the `FFMPEG_IMAGE` build argument contains `@sha256:`. Docker builds do not enforce the digest pin. Build with `--platform linux/amd64 --provenance=false`, because the function runs on x86_64 and Lambda takes a single-platform manifest.
5. Run `npx cdk diff` and check every change.
6. Run `npx cdk deploy --all` only after the approval in the section above.
7. Copy the stack outputs into the Vercel environment: `MediaBucketName` as `S3_BUCKET`, `TableName` as `DDB_TABLE`, `WorkerFunctionName` as `WORKER_FUNCTION_NAME` and `BoothRoleArn` as `AWS_ROLE_ARN`. The names are generated, so they differ per deploy. Record the budget alerts. Do not record account IDs in the repository.

GitHub Actions uses the deploy role from the `GhostNarratorDeploy` stack through OIDC, for runs on `main`. The role may push to the one ECR repository named in `WORKER_IMAGE_URI` and update the worker function code. No access key is created. The manual workflow `.github/workflows/deploy-worker.yml` does the build, push and update. It runs only when the maintainer starts it, after setting the repository variables listed at its top. After it runs, set `WORKER_IMAGE_URI` to the pushed tag before the next `cdk deploy`, or that deploy points the function back at the old image.

The worker is invoked asynchronously for an analysis run. A failed invocation is not retried. Its event goes to the `WorkerFailureQueue` (SQS, 14 days), so the maintainer can see it in the console. A CloudWatch alarm watches the visible-message count and notifies the address in `BUDGET_ALERT_EMAIL`; confirm the emailed subscription after the first deploy, or the alarm notifications will not arrive. Budgets alert but do not hard-cap spend.

## Rollback

- Booth: redeploy the previous Vercel production deployment from the Vercel dashboard.
- Worker: point the Lambda at the previous image URI and deploy the `GhostNarratorWorker` stack again.
- Data: the table and the bucket have the RETAIN removal policy. Deleting a stack does not delete them. Delete them by hand only after the owner decides.

## Owner items

| Item | Status | Owner |
|---|---|---|
| Deploy approval | Done 2026-11-25 | Maintainer |
| Vercel project, OIDC Federation and environment values | Done 2026-11-25; OIDC federation with the team issuer is live | Maintainer |
| Bedrock access for the worker | Closed: account 4226 API key is set as `AWS_BEARER_TOKEN_BEDROCK` in the Lambda environment. Do not enable Nova Lite in account 8207 | Maintainer |
| AWS account, region and bootstrap | Done 2026-11-25; `us-east-1`, account 8207 | Maintainer |
| Worker image build and push | Done 2026-11-25; ECR `ghost-narrator-worker:latest` on static ffmpeg 7.0.2 | Maintainer |
| `cdk deploy` | Done 2026-11-25; six stacks live | Maintainer, after approval |
| Headers check on the deployed URL | Done 2026-11-25/26; CSP, HSTS, `nosniff`, `DENY` and referrer policy verified on every public route | Maintainer |
