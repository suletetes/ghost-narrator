# Cost

**Status:** Estimate only. No AWS resources exist and nothing has been spent. Every number is labeled **Verified** (checked on a vendor page, source named) or **Assumed** (an estimate by the maintainer). Measured cost per video minute is gate item G6 and is blank until measured (REQ-CST-002).

## Figures

| Item | Figure | Label | Source or note |
|---|---|---|---|
| Amazon Polly Standard | $4 per 1M characters | Verified | Maintainer research, date not recorded (confirm on the AWS Polly pricing page) |
| Amazon Polly Neural | $16 per 1M characters | Verified | Maintainer research, date not recorded (confirm on the AWS Polly pricing page) |
| Vercel Hobby | $0, non-commercial use only | Verified | Maintainer research, date not recorded (confirm on the Vercel pricing page) |
| Vercel Pro | $20 per month | Verified | Maintainer research, date not recorded (confirm on the Vercel pricing page) |
| New AWS account credits | up to $200 | Verified | Maintainer research, date not recorded (confirm on the AWS Free Tier page). Depends on the account |
| Bedrock vision per-token price | not stated here | Not verified | Check the Bedrock pricing page and record the page date |
| Lambda, S3, DynamoDB on-demand | not stated here | Not verified | Check each AWS pricing page when the infra is sized |
| Total project spend, lean | about $5 to $30 | Assumed | Maintainer estimate |
| Total project spend, comfortable ceiling | under $150 | Assumed | Maintainer estimate |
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
