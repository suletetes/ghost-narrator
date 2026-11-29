---
inclusion: fileMatch
fileMatchPattern: "{infra/**,worker/**,**/aws/**,.env.example}"
---

# AWS steering

Backend runs on AWS. The frontend runs on Vercel. Infrastructure is AWS CDK in TypeScript under `infra/`; six stacks are deployed in `us-east-1`, account 8207. The maintainer deploys; agents produce CDK code and documentation (rule 4).

## Services

| Need | Service | Notes |
| --- | --- | --- |
| Vision drafting | Amazon Bedrock | Behind one `VisionDrafter` interface. Model ID from `BEDROCK_MODEL_ID`. |
| Voice and durations | Amazon Polly Neural | Use the rendered audio length as the duration of record (REQ-SCH-001). Speech marks give word timing only. Do not estimate. |
| Storage | S3 | Video, frames, exports. Private. |
| Media worker | Lambda container image | ffmpeg: shot, title-card and silence detection, keyframes. 15 minute limit, so short clips. |
| State | DynamoDB on-demand | Behind a repository interface. Supabase was the alternative (see ADR). |

## Cost guardrails

- AWS Budgets alarms at 25 and 50 USD (Assumption thresholds, see `docs/COST.md`). Create them before the first deploy.
- Expire uploads and frames with an S3 lifecycle rule. Block all public access on every bucket.
- Tear down after 2027-01-29 following `docs/RUNBOOK.md`.
- Cache frame descriptions by image hash.
- Use a cheap model during development.
- Judge path uses pre-processed clips.
- Public generation is gated by a daily cap or invite code.
- Labels: every price and total lives in `docs/COST.md` with a status (Verified with source and date, or Assumption). Do not restate prices in other files.

## Rules

1. Least privilege IAM. One role per function. OIDC for CI.
2. No hardcoded region, account id, model id, bucket or table names. Read from the environment.
3. No access keys in the repository or in Vercel env except through a scoped role mechanism the owner approves.
4. Do not create or modify real AWS resources from an agent session. Produce CDK and docs, the owner deploys.
5. Everything stays online and free for judges until 2027-01-29.
