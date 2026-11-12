# Price retrieval, 2026-11-12

Real retrieval of the vendor prices used in `docs/COST.md`. Nothing here is estimated: `extract-output.txt` is the output of `extract.mjs` run on 2026-11-12, and `cost-model-output.txt` is the output of `cost-model.mjs` run the same day.

## Files

| File | What it is |
|---|---|
| `extract.mjs` | Fetches the AWS Price List bulk files for `us-east-1` and prints only the rows used. Raw files are not stored |
| `extract-output.txt` | Output of `extract.mjs` (trimmed to the rows used) |
| `cost-model.mjs` | Recomputes every worked total in `docs/COST.md`. Workload sizes are Assumptions listed in the script |
| `cost-model-output.txt` | Output of `cost-model.mjs` |

Run both with `node <file>` from the repository root. `extract.mjs` needs network access.

## Offer files read

Base URL: `https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/<offer>/current/us-east-1/index.json`

| Offer | Publication date in file | Used for |
|---|---|---|
| AmazonPolly | 2026-10-22 | Polly Standard and Neural |
| AWSLambda | 2026-11-11 | Lambda compute and requests |
| AmazonS3 | 2026-11-09 | S3 storage and requests |
| AmazonDynamoDB | 2026-11-11 | DynamoDB on-demand and storage |
| AmazonECS | 2026-11-11 | Fargate vCPU and memory |
| AmazonBedrockFoundationModels | 2026-11-09 | Claude Haiku 4.5 and Sonnet 4.5 |
| AmazonBedrock | 2026-11-11 | Amazon Nova 2 Lite |

## Vendor pages read (HTTP 200, 2026-11-12)

- [aws.amazon.com/polly/pricing](https://aws.amazon.com/polly/pricing/): Standard $4, Neural $16 per 1M characters, free tier, $200 credits note.
- [aws.amazon.com/free](https://aws.amazon.com/free/): up to $200 over 6 months, $100 at sign-up and up to $100 more. The Free plan account closes 6 months after opening or when credits run out.
- [aws.amazon.com/lambda/pricing](https://aws.amazon.com/lambda/pricing/): free tier of 1M requests and 400,000 GB-s per month.
- [platform.claude.com/docs/en/build-with-claude/vision](https://platform.claude.com/docs/en/build-with-claude/vision): image tokens are ceil(width / 28) x ceil(height / 28), standard tier capped at 1,568 tokens. Haiku 4.5 and Sonnet 4.5 are in its vision model list, and the page marks Amazon Bedrock as a stable platform.
- [docs.aws.amazon.com/nova/latest/nova2-userguide/using-multimodal-models.html](https://docs.aws.amazon.com/nova/latest/nova2-userguide/using-multimodal-models.html): Nova 2 bills a flat 230 tokens per image.
- [vercel.com/docs/plans/hobby](https://vercel.com/docs/plans/hobby) and [vercel.com/docs/limits/fair-use-guidelines](https://vercel.com/docs/limits/fair-use-guidelines): Hobby is non-commercial personal use only.
- [vercel.com/pricing](https://vercel.com/pricing): Pro $20 per month with $20 of included usage credit.
- [supabase.com/pricing](https://supabase.com/pricing): Free $0 with 500 MB database, paused after 1 week of inactivity. Pro from $25 per month.

## Blocked hosts

None. Every host above answered. The AWS pricing pages for Bedrock, S3, DynamoDB and Fargate load their prices with JavaScript, so the bulk Price List files were used for those numbers instead of the page text.

## Limits of this log

- Only `us-east-1` was read.
- Prices were read once, on 2026-11-12. They are not a time series.
- Vendor page text was read by fetching the HTML and searching it. No screenshots were taken.
