# Cost

**Model-name note (2026-11-30):** the worker calls `amazon.nova-lite-v1:0` (Amazon **Nova Lite** v1), which is a different model from **Nova 2 Lite**. The worked totals in this file that say "Nova 2 Lite" assume Nova 2 Lite prices and are **not** the cost of the deployed worker. Use the `amazon.nova-lite-v1:0` rows ($0.06 / $0.24 per 1M) for any G6 calculation, or read actual usage from the account 4226 Bedrock bill. **Infrastructure account 8207 measured ~$0** on the AWS Cost Explorer API for 2026-11-24..12-01 (free tier / credits; `Estimated=true`).

**Status:** Live deployment plus measured cost. AWS resources are deployed in account 8207. Cost per video minute is measured from a real live run (gate G6): **$0.000926 per minute**, inputs in `evidence/gate/g6/report.md`. This file is the single source of truth for every price and total in the repository. Other documents link here and do not restate numbers.

**Last verified:** 2026-11-12. Prices change. Re-read the sources below before submission, and again if a Verified figure is older than a month.

Every figure carries one status:

- **Verified YYYY-MM-DD**: read from the source named in the same row on that date.
- **Assumption**: a choice or estimate by the maintainer with no vendor source. Totals built on Assumption inputs are Assumption.
- **Not measured**: needs a real run (gate G6, REQ-CST-002).

The retrieval commands and trimmed output are in [`evidence/runs/2026-11-12-price-retrieval/`](../evidence/runs/2026-11-12-price-retrieval/README.md). The worked totals below are recomputed by `cost-model.mjs` in the same folder.

Unit prices for AWS services are for US East (N. Virginia), `us-east-1`, USD, on-demand, read from the [AWS Price List bulk API](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/index.json) (offer files named in the Source column).

## Figures

| Item | Unit | Price | Status | Source | Retrieved |
|---|---|---|---|---|---|
| Amazon Nova 2 Lite, input | per 1M tokens | $0.33 | Verified 2026-11-12 | [AmazonBedrock offer](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonBedrock/current/us-east-1/index.json), published 2026-11-11 | 2026-11-12 |
| Amazon Nova 2 Lite, output | per 1M tokens | $2.75 | Verified 2026-11-12 | [AmazonBedrock offer](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonBedrock/current/us-east-1/index.json), published 2026-11-11 | 2026-11-12 |
| **Amazon Nova Lite (`amazon.nova-lite-v1:0`, in-region), input** - the model the worker actually calls | per 1M tokens | $0.06 | Verified 2026-11-30 | [AmazonBedrock offer](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonBedrock/current/us-east-1/index.json), model "Nova Lite", $0.00006 per 1K; matches `evidence/gate/g5/RUN-LOG.md` | 2026-11-30 |
| **Amazon Nova Lite (`amazon.nova-lite-v1:0`, in-region), output** - the model the worker actually calls | per 1M tokens | $0.24 | Verified 2026-11-30 | [AmazonBedrock offer](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonBedrock/current/us-east-1/index.json), model "Nova Lite", $0.00024 per 1K; matches `evidence/gate/g5/RUN-LOG.md` | 2026-11-30 |
| Claude Haiku 4.5, input (in-region) | per 1M tokens | $1.10 | Verified 2026-11-12 | [AmazonBedrockFoundationModels offer](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonBedrockFoundationModels/current/us-east-1/index.json), published 2026-11-09 | 2026-11-12 |
| Claude Haiku 4.5, output (in-region) | per 1M tokens | $5.50 | Verified 2026-11-12 | [AmazonBedrockFoundationModels offer](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonBedrockFoundationModels/current/us-east-1/index.json), published 2026-11-09 | 2026-11-12 |
| Claude Haiku 4.5, input and output, Global cross-region | per 1M tokens | $1.00 and $5.00 | Verified 2026-11-12 | [AmazonBedrockFoundationModels offer](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonBedrockFoundationModels/current/us-east-1/index.json) | 2026-11-12 |
| Claude Haiku 4.5, input and output, batch (in-region) | per 1M tokens | $0.55 and $2.75 | Verified 2026-11-12 | [AmazonBedrockFoundationModels offer](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonBedrockFoundationModels/current/us-east-1/index.json) | 2026-11-12 |
| Claude Sonnet 4.5, input (in-region) | per 1M tokens | $3.30 | Verified 2026-11-12 | [AmazonBedrockFoundationModels offer](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonBedrockFoundationModels/current/us-east-1/index.json), published 2026-11-09 | 2026-11-12 |
| Claude Sonnet 4.5, output (in-region) | per 1M tokens | $16.50 | Verified 2026-11-12 | [AmazonBedrockFoundationModels offer](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonBedrockFoundationModels/current/us-east-1/index.json), published 2026-11-09 | 2026-11-12 |
| Claude Sonnet 4.5, input and output, Global cross-region | per 1M tokens | $3.00 and $15.00 | Verified 2026-11-12 | [AmazonBedrockFoundationModels offer](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonBedrockFoundationModels/current/us-east-1/index.json) | 2026-11-12 |
| Claude Sonnet 4.5, input and output, batch (in-region) | per 1M tokens | $1.65 and $8.25 | Verified 2026-11-12 | [AmazonBedrockFoundationModels offer](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonBedrockFoundationModels/current/us-east-1/index.json) | 2026-11-12 |
| Amazon Polly Standard voices | per 1M characters | $4.00 | Verified 2026-11-12 | [Polly pricing](https://aws.amazon.com/polly/pricing/) and [AmazonPolly offer](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonPolly/current/us-east-1/index.json) | 2026-11-12 |
| Amazon Polly Neural voices | per 1M characters | $16.00 | Verified 2026-11-12 | [Polly pricing](https://aws.amazon.com/polly/pricing/) and [AmazonPolly offer](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonPolly/current/us-east-1/index.json) | 2026-11-12 |
| AWS Lambda compute (x86, first 6 billion GB-s per month) | per GB-second | $0.0000166667 | Verified 2026-11-12 | [AWSLambda offer](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AWSLambda/current/us-east-1/index.json), published 2026-11-11 | 2026-11-12 |
| AWS Lambda requests | per request ($0.20 per 1M) | $0.0000002 | Verified 2026-11-12 | [AWSLambda offer](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AWSLambda/current/us-east-1/index.json), published 2026-11-11 | 2026-11-12 |
| Amazon S3 Standard storage (first 50 TB) | per GB-month | $0.023 | Verified 2026-11-12 | [AmazonS3 offer](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonS3/current/us-east-1/index.json), published 2026-11-09 | 2026-11-12 |
| Amazon S3 PUT, COPY, POST, LIST | per 1,000 requests | $0.005 | Verified 2026-11-12 | [AmazonS3 offer](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonS3/current/us-east-1/index.json), published 2026-11-09 | 2026-11-12 |
| Amazon S3 GET and other requests | per 10,000 requests | $0.004 | Verified 2026-11-12 | [AmazonS3 offer](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonS3/current/us-east-1/index.json), published 2026-11-09 | 2026-11-12 |
| Amazon DynamoDB on-demand write | per 1M write request units | $0.625 | Verified 2026-11-12 | [AmazonDynamoDB offer](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonDynamoDB/current/us-east-1/index.json), published 2026-11-11 | 2026-11-12 |
| Amazon DynamoDB on-demand read | per 1M read request units | $0.125 | Verified 2026-11-12 | [AmazonDynamoDB offer](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonDynamoDB/current/us-east-1/index.json), published 2026-11-11 | 2026-11-12 |
| Amazon DynamoDB storage beyond the first 25 GB | per GB-month | $0.25 | Verified 2026-11-12 | [AmazonDynamoDB offer](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonDynamoDB/current/us-east-1/index.json), published 2026-11-11 | 2026-11-12 |
| AWS Fargate vCPU (Linux x86) | per vCPU-hour | $0.04048 | Verified 2026-11-12 | [AmazonECS offer](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonECS/current/us-east-1/index.json), published 2026-11-11 | 2026-11-12 |
| AWS Fargate memory (Linux x86) | per GB-hour | $0.004445 | Verified 2026-11-12 | [AmazonECS offer](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonECS/current/us-east-1/index.json), published 2026-11-11 | 2026-11-12 |
| New AWS account credits, Free plan | up to $200 over 6 months ($100 at sign-up, up to $100 more for using services) | $200 | Verified 2026-11-12 | [AWS Free Tier](https://aws.amazon.com/free/) and [Polly pricing](https://aws.amazon.com/polly/pricing/) | 2026-11-12 |
| Vercel Hobby | per month, non-commercial personal use only | $0 | Verified 2026-11-12 | [Vercel Hobby plan](https://vercel.com/docs/plans/hobby) and [fair use guidelines](https://vercel.com/docs/limits/fair-use-guidelines) | 2026-11-12 |
| Vercel Pro | per month, includes $20 of usage credit | $20 | Verified 2026-11-12 | [Vercel pricing](https://vercel.com/pricing) | 2026-11-12 |
| Supabase Free (not used, ADR 0002) | per month | $0 | Verified 2026-11-12 | [Supabase pricing](https://supabase.com/pricing) | 2026-11-12 |
| Supabase Pro (not used, ADR 0002) | per month, from | $25 | Verified 2026-11-12 | [Supabase pricing](https://supabase.com/pricing) | 2026-11-12 |
| AWS Budgets alarm thresholds | per alarm | $25 and $50 | Assumption | Maintainer choice, sized against the $200 credit | not applicable |
| Spend ceiling, lean | whole project | $30 | Assumption | Maintainer target. The modeled total is below | not applicable |
| Spend ceiling, comfortable | whole project | $150 | Assumption | Maintainer target. The modeled total is below | not applicable |
| Cost per video minute | per minute | $0.000926 | Verified 2026-12-02 | Live local run with real Bedrock Nova Lite, [evidence/gate/g6/report.md](https://github.com/suletetes/ghost-narrator/blob/main/evidence/gate/g6/report.md) | 2026-12-02 |

### Non-price facts used by the models

| Fact | Value | Status | Source | Retrieved |
|---|---|---|---|---|
| Claude image tokens | ceil(width / 28) x ceil(height / 28). Standard tier: long edge at most 1,568 px and at most 1,568 visual tokens, larger images are downscaled | Verified 2026-11-12 | [Anthropic vision docs](https://platform.claude.com/docs/en/build-with-claude/vision) | 2026-11-12 |
| Nova 2 image tokens | Flat 230 tokens billed per image | Verified 2026-11-12 | [Amazon Nova 2 user guide](https://docs.aws.amazon.com/nova/latest/nova2-userguide/using-multimodal-models.html) | 2026-11-12 |
| Polly free tier | Standard: 5M characters per month. Neural: 1M characters per month for the first 12 months | Verified 2026-11-12 | [Polly pricing](https://aws.amazon.com/polly/pricing/) | 2026-11-12 |
| Lambda free tier | 1M requests and 400,000 GB-seconds per month | Verified 2026-11-12 | [Lambda pricing](https://aws.amazon.com/lambda/pricing/) | 2026-11-12 |
| DynamoDB free storage | First 25 GB-months | Verified 2026-11-12 | [AmazonDynamoDB offer](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonDynamoDB/current/us-east-1/index.json) | 2026-11-12 |
| AWS Free plan lifetime | The account closes 6 months after opening, or when credits run out, unless converted to a Paid plan | Verified 2026-11-12 | [AWS Free Tier](https://aws.amazon.com/free/) | 2026-11-12 |
| Supabase Free limits | 500 MB database, 1 GB file storage, projects paused after 1 week of inactivity | Verified 2026-11-12 | [Supabase pricing](https://supabase.com/pricing) | 2026-11-12 |
| Booth (web host) function time limit | Not checked. The analysis path does not depend on it, because the Booth only starts the Worker and reads state. Read the host's documented limit for the plan in use, and record it here as Verified with a source before any route is made longer than a short request | Assumption | Not checked | not applicable |

Notes on the table:

- The older rule of thumb "image tokens = width x height / 750" is not used. The current Anthropic page uses 28 x 28 pixel patches. At 1280 x 720 the patch rule gives 1,196 tokens, where width x height / 750 would give 1,229.
- "In-region" is the Regional price. A Global cross-region profile is about 9% cheaper on Claude and routes the request outside `us-east-1`. Batch is about half price and is asynchronous, so it does not suit an interactive studio.
- Vercel Hobby is non-commercial only. If the project becomes commercial, Pro applies.
- Prices apply only to the three models listed. Which model ids can be called depends on access granted in the AWS account and region.

## Controls (Planned, owner T-030)

| Control | REQ |
|---|---|
| AWS Budgets alarms at $25 and $50 | REQ-CST-001 |
| Cache frame descriptions by image hash | REQ-CST-007, REQ-DRF-004, REQ-DRF-011 |
| Cheap model while developing (set `BEDROCK_MODEL_ID` to it; no code reads `BEDROCK_CHEAP_MODEL_ID`) | REQ-CST-003 |
| Judge path uses pre-processed clips | REQ-CST-004 |
| Public generation behind an invite code or daily cap | REQ-CST-005, REQ-SEC-007 |
| Keep the app online until 2027-01-29, then tear down | REQ-CST-006 |

## Workload assumptions

These sizes are choices, not vendor facts. Change one and rerun `cost-model.mjs` to get new totals.

| Input | Value | Status |
|---|---|---|
| Shots per film minute | 7.5 (15 shots in 2 minutes, 75 in 10 minutes) | Assumption |
| Frame sent to the vision model | 1280 x 720, one frame per shot | Assumption |
| Text per draft call | 400 input tokens, 250 output tokens | Assumption |
| Critic call (text only) | 650 input tokens (prompt plus draft), 150 output tokens | Assumption |
| Input tokens per shot, Claude | 400 + 1,196 + 650 = 2,246 | Assumption |
| Input tokens per shot, Nova 2 Lite | 400 + 230 + 650 = 1,280 | Assumption |
| Output tokens per shot | 250 + 150 = 400 | Assumption |
| Narration | 600 characters per film minute, Neural voice | Assumption |
| Lambda worker | 60 GB-seconds per film minute (2 GB memory, 30 s), 2 invocations per shot | Assumption |
| S3 | 0.01 GB per film minute, stored 3 months, 2 PUT and 10 GET per shot | Assumption |
| DynamoDB | 10 writes and 20 reads per shot, 1 request unit each | Assumption |
| Always-on worker (comfortable case) | Fargate 0.25 vCPU and 0.5 GB | Assumption |
| Development month | 100 two-minute test clips and 5 ten-minute demo films (sensitivity figure: REQ-ING-003 rejects films over 180 seconds) | Assumption |

Free tiers and credits are not subtracted anywhere below. All totals are gross.

## Worked models

Status of every total in this section: Assumption (verified unit prices times assumed workload).

### Bedrock cost per shot

Formula: (input tokens x input price + output tokens x output price) / 1,000,000.

| Model | Calculation | Per shot |
|---|---|---|
| Nova 2 Lite | (1,280 x 0.33 + 400 x 2.75) / 1e6 | $0.001522 |
| Claude Haiku 4.5 | (2,246 x 1.10 + 400 x 5.50) / 1e6 | $0.004671 |
| Claude Sonnet 4.5 | (2,246 x 3.30 + 400 x 16.50) / 1e6 | $0.014012 |

### (a) Two-minute clip, 15 shots

Formula: shots x per-shot Bedrock cost + Polly + Lambda + S3 + DynamoDB.

- Polly: 2 x 600 = 1,200 characters x $16 / 1e6 = $0.0192.
- Lambda: 2 x 60 = 120 GB-s x $0.0000166667 = $0.0020, plus 30 requests x $0.0000002, negligible.
- S3: 0.02 GB x 3 months x $0.023 = $0.0014, plus 30 PUT and 150 GET = $0.0002. Total $0.0016.
- DynamoDB: 150 writes and 300 reads, about $0.0001.

| Model | Bedrock (15 x per shot) | Other services | Total |
|---|---|---|---|
| Nova 2 Lite | $0.0228 | $0.0229 | $0.0458 |
| Claude Haiku 4.5 | $0.0701 | $0.0229 | $0.0930 |
| Claude Sonnet 4.5 | $0.2102 | $0.0229 | $0.2331 |

### (b) Ten-minute film, 75 shots

Same formula with 75 shots, 6,000 Polly characters ($0.0960), 600 Lambda GB-s ($0.0100), 0.1 GB on S3 for 3 months plus requests ($0.0080), DynamoDB ($0.0007). Other services total $0.1147.

| Model | Bedrock (75 x per shot) | Other services | Total |
|---|---|---|---|
| Nova 2 Lite | $0.1142 | $0.1147 | $0.2288 |
| Claude Haiku 4.5 | $0.3503 | $0.1147 | $0.4649 |
| Claude Sonnet 4.5 | $1.0509 | $0.1147 | $1.1655 |

### (c) One month of development

Formula: 100 x two-minute clip + 5 x ten-minute film, with the model named per case. The ten-minute term is a sensitivity figure, because REQ-ING-003 rejects films longer than 180 seconds.

| Case | Calculation | Total |
|---|---|---|
| Lean: Nova 2 Lite for clips, Haiku 4.5 for films | 100 x $0.0458 + 5 x $0.4649 | $6.90 |
| Comfortable: Haiku 4.5 for clips, Sonnet 4.5 for films | 100 x $0.0930 + 5 x $1.1655 | $15.13 |
| Runaway: Sonnet 4.5 for 100 development films and 200 public films, no cache, no cap | 300 x $1.1655 | $349.66 |

### Hosting window to 2027-01-29

The window runs from 2026-11-12 to 2027-01-29: 78 days, 1,872 hours.

| Item | Calculation | Cost |
|---|---|---|
| Always-on worker on Fargate | (0.25 x $0.04048 + 0.5 x $0.004445) x 1,872 = $0.012343 x 1,872 | $23.11 |
| Vercel Pro, only if commercial | 3 billing months (Nov, Dec, Jan) x $20 | $60.00 |
| Vercel Hobby | non-commercial | $0 |
| Lambda, S3, DynamoDB at idle | no requests, storage under 1 GB | pennies |

The lean case uses Lambda for the worker, so it has no Fargate line. The AWS Free plan closes the account 6 months after opening. An account opened before 2026-07-29 closes before 2027-01-29 unless converted to a Paid plan, so keeping the app online may need a Paid plan whatever the totals say.

### Project totals

Formula: one development month + hosting window.

| Case | Calculation | Total | Ceiling |
|---|---|---|---|
| Lean (Hobby, Lambda only) | $6.90 + $0 | $6.90 | under $30 |
| Comfortable (Pro, Fargate worker) | $15.13 + $23.11 + $60.00 | $98.23 | under $150 |
| Runaway | $349.66 + $23.11 + $60.00 | $432.76 | none |

The older estimate of $5 to $30 lean and under $150 comfortable is consistent with these totals. The totals are still Assumption because the workload sizes are.

### Workload at the current limits

Inputs: the REQ-PRD-007 target is 60 to 180 seconds. The REQ-ING-003 hard limit used here is 180 seconds (Assumption A-10). Each figure is the Bedrock cost (shots times the per-shot cost in the table above) plus the other services, which are $0.0115 per film minute: Polly $0.0096, Lambda $0.0010 plus requests, S3 $0.0008, DynamoDB $0.0001. The per-minute figures use 7.5 shots per film minute, the workload assumption above.

| Clip length | Shots | Nova 2 Lite | Claude Haiku 4.5 | Claude Sonnet 4.5 |
|---|---|---|---|---|
| 60 s (bottom of the REQ-PRD-007 target) | 7.5 | $0.0229 | $0.0465 | $0.1166 |
| 180 s (top of the target and the REQ-ING-003 limit) | 22.5 | $0.0686 | $0.1395 | $0.3497 |

Worked line for 180 s on Claude Sonnet 4.5: 22.5 x $0.014012 = $0.3153 for Bedrock, plus $0.0344 for other services, is $0.3497. Five 180 s demo films cost $0.34 on Nova 2 Lite, $0.70 on Claude Haiku 4.5 and $1.75 on Claude Sonnet 4.5. Status of every figure in this subsection: Assumption (verified unit prices times the workload assumptions; the cost per minute is not measured, see below).

Sizes above 180 s are sensitivity figures only. The worked models and project totals in the sections above use 10 minute films, which lie outside the REQ-PRD-007 target. SA-070 records that mismatch, and the owner decides whether those sections change.

Owner items, not done by the coder:

- Cost per video minute, measured from a real live run: $0.000926, computed from 11,728 input and 1,246 output tokens on the 65 s clip; inputs and script output in `evidence/gate/g6/report.md` (gate G6).
- Plan to keep the app online until 2027-01-29: decision D-012, pending, owner item (T-030).
- REQ-ING-003 limit: SA-031 says REQ-ING-003 accepts up to 300 seconds by default, while Assumption A-10 uses 180 seconds. The owner decides which limit applies. This table follows A-10 until then.

### Plan decision

The AWS Free plan closes an account 6 months after opening. The plan that keeps the app online until 2027-01-29 is decision D-012 (Decision pending, owner task T-030). REQ-CST-006 requires the app to stay online and free for judges until then.

### Abuse-cap guidance

Public generation is the only path where a stranger controls the spend. Cap it before it is exposed (REQ-CST-005).

- Cap the film length. At 10 minutes on Sonnet 4.5 one job costs about $1.17. At 2 minutes it costs about $0.23. The ten-minute figure is a sensitivity figure, above the 180 second limit.
- A $25 budget covers 21 ten-minute Sonnet 4.5 films ($25 / $1.1655), a sensitivity figure. A $50 budget covers 42.
- Set the daily job cap so that cap x per-job cost stays under the lower alarm. For example, 10 jobs per day at $1.17 is about $11.66 per day, which passes $25 in 3 days. Plan the cap against the days between checks, not only per day.
- Use the cheap model for public runs. Nova 2 Lite on the same ten-minute film costs $0.23, about 5 times less.
- Cache by image hash so a repeated frame is not paid twice.

## Remaining Assumption and why

| Line | Why it is still an Assumption |
|---|---|
| Budgets alarm thresholds, spend ceilings | Maintainer choices, not vendor facts |
| Token counts per call, narration length, worker size, request counts | Design inputs. No run has measured them. Replace with G6 data |
| All worked totals | Built on the inputs above |
| Cost per video minute | Measured: $0.000926 per minute from a real live run on the G1 clip (gate G6) |
| Whether Free plan credits cover the project | Depends on the owner's account age and plan. Not stated in any repository file |
| Model availability in the owner's account and region | Bedrock model access is per account. Not checked here |

## How cost per minute will be computed

1. Run the G1 clip (60 to 90 s) once with a known model id.
2. Read usage for the run from the AWS console or bill: model input and output tokens, Polly characters, Lambda duration, S3 requests.
3. Multiply by the unit prices above on the run date.
4. Divide by clip minutes. Publish the inputs next to the result.

## Rules

- No number goes into product copy unless it is in this file with a status (REQ-PRD-005).
- Other documents point here. They do not restate prices.
- If a Verified figure is older than a month at submission time, check it again and update the retrieval log.
