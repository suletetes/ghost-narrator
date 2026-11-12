# Cost

**Status:** Estimate only. No AWS resources exist and nothing has been spent. Every number is labeled **Verified** (checked on a vendor page, source named) or **Assumed** (an estimate by the maintainer). Measured cost per video minute is gate item G6 and is blank until measured (REQ-CST-002).

## Figures

Verified rows were read on the vendor page on 2026-11-12. Prices change, so re-check before submission.

| Item | Figure | Label | Source |
|---|---|---|---|
| Amazon Polly Standard voices | $4.00 per 1M characters (speech or speech marks) | Verified 2026-11-12 | [Polly pricing](https://aws.amazon.com/polly/pricing/) |
| Amazon Polly Neural voices | $16.00 per 1M characters (speech or speech marks) | Verified 2026-11-12 | [Polly pricing](https://aws.amazon.com/polly/pricing/) |
| Polly free tier | Standard: 5M characters per month. Neural: 1M characters per month for the first 12 months | Verified 2026-11-12 | [Polly pricing](https://aws.amazon.com/polly/pricing/) |
| New AWS account credits | Up to $200 over 6 months for accounts opened since 2025-07-15 ($100 at sign-up, up to $100 more for using services) | Verified 2026-11-12 | [AWS Free Tier](https://aws.amazon.com/free/) and the Polly pricing page. Applies only to a new account |
| Vercel Hobby | $0. Non-commercial, personal use only | Verified 2026-11-12 | [Vercel Hobby plan](https://vercel.com/docs/plans/hobby) |
| Vercel Pro | $20 per month, includes $20 of usage credit | Verified 2026-11-12 | [Vercel pricing](https://vercel.com/pricing) |
| Bedrock vision per-token price | not stated here | Not verified | Check the [Bedrock pricing page](https://aws.amazon.com/bedrock/pricing/) and record the page date |
| Lambda, S3, DynamoDB on-demand, Fargate | not stated here | Not verified | Check each AWS pricing page when the infra is sized |
| Supabase | not stated here | Not verified | Not used (ADR 0002) |
| Budgets alarm thresholds | $25 and $50 | Assumed | Maintainer choice, sized against the $200 credit |
| Total project spend, lean | about $5 to $30 | Assumed | Maintainer estimate, no AWS usage measured yet |
| Total project spend, comfortable ceiling | under $150 | Assumed | Maintainer estimate, no AWS usage measured yet |
| Cost per video minute | blank | Not measured | Gate G6, `evidence/gate/g6/` |

Vercel Hobby is non-commercial only. If the project becomes commercial, Pro applies.

## Controls (Planned, owner T-030)

| Control | REQ |
|---|---|
| AWS Budgets alarms at $25 and $50 | REQ-CST-001 |
| Cache frame descriptions by image hash | REQ-CST-003, REQ-DRF-004 |
| Cheap model while developing (`BEDROCK_CHEAP_MODEL_ID`) | REQ-CST-003 |
| Judge path uses pre-processed clips | REQ-CST-004 |
| Public generation behind an invite code or daily cap | REQ-CST-005, REQ-SEC-007 |
| Keep the app online until 2027-01-29, then tear down | REQ-CST-006 |

## How cost per minute will be computed

1. Run the G1 clip (60 to 90 s) once with a known model id.
2. Read usage for the run from the AWS console or bill: model input and output tokens, Polly characters, Lambda duration, S3 requests.
3. Multiply by the unit prices on the pricing pages on the run date.
4. Divide by clip minutes. Publish the inputs next to the result.

## Rules

- No number goes into product copy unless it is in this table with a label (REQ-PRD-005).
- If a Verified figure is older than a month at submission time, check it again.
