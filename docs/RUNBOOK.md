# Runbook

**Status:** Plan only. Nothing is deployed and no AWS resources exist. Deployment needs explicit approval from the maintainer (task T-033). Do not run anything here against a real account until then.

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
| `AWS_REGION` | Region for all AWS calls |
| `BEDROCK_MODEL_ID` | Vision model id. Decision pending, task T-013 |
| `BEDROCK_CHEAP_MODEL_ID` | Named in docs only. No code path reads it (REQ-DRF-003). Development and public deployments set `BEDROCK_MODEL_ID` to the cheap model |
| `POLLY_VOICE_IDS` | Comma separated list of Neural voice ids. A cue is measured only when the list names a voice (Assumption A-12) |
| `S3_BUCKET` | Bucket for video, frames, exports |
| `DDB_TABLE` | DynamoDB table name |
| `INVITE_CODE` | Gate for generation endpoints, compared in constant time (REQ-SEC-026) |
| `DAILY_GENERATION_CAP` | Maximum generations per UTC day, default 20 (Assumption A-15) |
| `WORKER_FUNCTION_NAME` | Name of the Worker Lambda the Booth starts for an analysis run |

AWS access keys are not used. Vercel reaches AWS through an IAM role with OIDC federation (REQ-SEC-001).

## Deploy plan (Planned, T-025 and T-033)

1. Maintainer enables Bedrock model access in their own AWS account and records the model id (T-013).
2. Create AWS Budgets alarms at $25 and $50 before anything else.
3. Run `npx cdk synth` in `infra/` and review the template.
4. With maintainer approval, `cdk deploy` the stacks: S3, DynamoDB, Lambda container, Budgets, OIDC role.
5. Build and push the worker image. Test with a tiny clip.
6. Set environment variables in the Vercel project. Deploy the Booth.
7. Verify headers on the deployed URL with `curl -I` and save the output in `evidence/deploy/`.
8. Open the app logged out. Confirm demo mode works without sign-in (REQ-DEM-001).
9. Confirm the invite code and daily cap reject requests as designed.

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

The judging period ends 2027-01-29 (REQ-CST-006). The time of day in earlier drafts, 1:00 PM PT, is not sourced and is an Assumption (A-24). Tear down after the judging period. Keep the repository public and the README honest about the app being offline.

1. Export anything worth keeping to `evidence/`.
2. `cdk destroy` all stacks. Empty the S3 bucket first. Also delete the ECR repository images, CloudWatch log groups, the OIDC provider and role, and any Polly lexicons.
3. Delete the Vercel project or revert it to a static notice page.
4. Confirm in the AWS Billing console that no resources remain.
5. Record the date here.

Teardown date: not yet done.
