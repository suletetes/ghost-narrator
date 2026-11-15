# Deploy

**Status: instructions only. Nothing is deployed.** A deploy needs the maintainer's explicit approval (`.kiro/steering/aws.md`, rule 4). Owner item T-033. This file does not start a deploy and records no deployed URL.

This file covers two targets: the Booth (Next.js app, Vercel) and the AWS stacks (CDK, GitHub OIDC). Costs are in [COST.md](COST.md). Environment names are in [`.env.example`](../.env.example). Values never go into the repository.

## Before any deploy

1. The maintainer approves the deploy in writing. Record the approval in `docs/GATE.md` or in the release notes.
2. The gate results and the cost controls in [COST.md](COST.md) are recorded. The G6 cost figure and decision D-012 are owner items, so they must be recorded before the approval.
3. `npm run typecheck`, `npm test` and `npm --workspace @ghost-narrator/booth run build` exit 0 on the commit to deploy.
4. An AWS account and a Vercel account exist. Nothing here creates them.

## Part 1: Booth on Vercel

The Booth reads and writes AWS through its server routes. It needs AWS credentials in Vercel project settings, not in the repository.

1. Create a Vercel project from the GitHub repository. Set the root directory to `apps/booth`. Vercel reads the Node version from `.nvmrc` (22).
2. Set these environment variables in the Vercel project settings, for the Production environment. Use the names from `.env.example`:
   - `AWS_REGION`
   - `BEDROCK_MODEL_ID` (set it to the cheap model for development and public generation, REQ-DRF-003), `POLLY_VOICE_IDS`
   - `S3_BUCKET`, `DDB_TABLE`, `WORKER_FUNCTION_NAME`
   - `INVITE_CODE`, `DAILY_GENERATION_CAP`
   - AWS credentials for the Booth runtime. Use a role with the least permissions the Booth needs, and never a long-lived access key in the repository.
3. Deploy the production branch. Do not enable preview deployments for the public URL until the owner approves them.
4. Check the response headers on the deployed URL. The Content-Security-Policy is set per request by `apps/booth/proxy.ts`, with a fresh nonce for scripts (`apps/booth/next.config.ts` leaves it out on purpose). Record the output of `curl -I <url>` in `evidence/deploy/`, with the URL redacted if it is private.

## Part 2: AWS stacks with CDK

The stacks are in `infra/`. Their contents and open items are in [infra/README.md](../infra/README.md).

Before any command that calls AWS:

1. Confirm the target account and region with the maintainer. Do not reuse credentials from another project.
2. Confirm there is no existing GitHub OIDC provider in the account. A second provider with the same URL fails at deploy.

Steps, run from `infra/` by the maintainer:

1. Set the required names, with values from the maintainer: `WORKER_IMAGE_URI`, `BUDGET_ALERT_EMAIL`, `GITHUB_REPOSITORY`. Pass the worker context with the synth command: `-c BEDROCK_MODEL_ID=<model id>` and `-c POLLY_VOICE_IDS=<comma separated voice ids>`. Synth fails and names the key when either one is missing. No default is used. Also pass `-c BOOTH_ORIGINS=<the Booth production origin>` so browser uploads to the media bucket work. Without it the bucket has no CORS rule.
2. Run `npx cdk synth` and read the templates in `infra/cdk.out/`. Synth needs no AWS credentials.
3. Bootstrap the account once with `npx cdk bootstrap aws://<account>/<region>`. This creates CDK's own bootstrap resources.
4. Build and push the worker image from `worker/Dockerfile` to the registry, then set `WORKER_IMAGE_URI` to that image URI. Before the build, check by hand that the `FFMPEG_IMAGE` build argument contains `@sha256:`. Docker builds do not enforce the digest pin, and no script checks it.
5. Run `npx cdk diff` and check every change.
6. Run `npx cdk deploy --all` only after the approval in the section above.
7. Copy the stack outputs into the Vercel environment: `MediaBucketName` as `S3_BUCKET`, `TableName` as `DDB_TABLE` and `WorkerFunctionName` as `WORKER_FUNCTION_NAME`. The names are generated, so they differ per deploy. Record the budget alerts. Do not record account IDs in the repository.

GitHub Actions uses the deploy role from the `GhostNarratorDeploy` stack through OIDC. The role may only update the worker function code, for pushes to `main`. No access key is created.

## Rollback

- Booth: redeploy the previous Vercel production deployment from the Vercel dashboard.
- Worker: point the Lambda at the previous image URI and deploy the `GhostNarratorWorker` stack again.
- Data: the table and the bucket have the RETAIN removal policy. Deleting a stack does not delete them. Delete them by hand only after the owner decides.

## Owner items

| Item | Status | Owner |
|---|---|---|
| Deploy approval | Not done | Maintainer |
| Vercel project and environment values | Not done | Maintainer |
| AWS account, region and bootstrap | Not done | Maintainer |
| Worker image build and push | Not done | Maintainer |
| `cdk deploy` | Not done | Maintainer, after approval |
| Headers check on the deployed URL | Not done | Maintainer |
