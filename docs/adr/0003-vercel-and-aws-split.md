# ADR 0003: Web on Vercel, backend on AWS

- **Status:** Accepted
- **Date:** 2026-11-11
- **Owner:** suletetes
- **Related:** D-003; REQ-SEC-001, REQ-CST-006

## Context

The studio is a Next.js app. The pipeline needs ffmpeg, a vision model, speech synthesis and object storage. The maintainer chose Vercel for the frontend and AWS for the backend.

## Decision

Host the Booth on Vercel. Run the worker, storage, data and model calls on AWS. The Booth reaches AWS through IAM roles with OIDC. No long-lived access keys are stored in the repository or in Vercel.

## Consequences

- Two platforms to monitor and two places to set environment variables (see `docs/RUNBOOK.md`).
- Vercel Hobby is free but non-commercial only. Vercel Pro is $20 per month. Both figures are Verified with sources in `docs/COST.md`.
- Cross-origin and header rules need checking on the deployed URL (task T-033).
- Two platforms now need monitoring. The deploy was completed on 2026-11-25; see `docs/deploy.md` and `docs/RUNBOOK.md`.

## Implementation (2026-11-16)

Audit finding 1 (`docs/AUDIT-2026-11-15.md`): the Booth had no credential path that met this decision. The chosen mechanism is Vercel OIDC Federation in Team issuer mode:

- The `GhostNarratorBoothAccess` stack (`infra/src/stacks/booth-access-stack.ts`) makes an IAM OIDC provider for `https://oidc.vercel.com/<team>` and one role, `BoothRole`. The role trusts the audience `sts.amazonaws.com` and the subject `owner:<team>:project:<project>:environment:production` only. It is made when the CDK context keys `VERCEL_TEAM_SLUG` and `VERCEL_PROJECT_NAME` are both set.
- The role may use the Booth's DynamoDB item actions on the table, get, put and delete objects under the Booth prefixes, list the bucket, and invoke the worker function. Nothing else.
- The Booth builds every AWS client with `awsClientConfig` (`apps/booth/lib/aws.ts`). When `AWS_ROLE_ARN` is set, credentials come from `@vercel/oidc-aws-credentials-provider` (pinned 3.3.21, Apache-2.0). Without it, the default chain is used, which is what local runs with the maintainer's own profile need.
- Source: Vercel docs, "Connect to Amazon Web Services" (vercel.com/docs/oidc/aws), read 2026-11-16.

Status: written and tested by synth assertions, deployed 2026-11-25 (owner item T-033 closed). Vercel assumes the Booth role through OIDC; the account 8207 IAM key is used only for infrastructure work, and Bedrock uses the account 4226 API key.
