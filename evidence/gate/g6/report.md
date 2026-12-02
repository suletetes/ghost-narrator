# G6 Cost per Video Minute

Date: 2026-12-02
Clip: real-footage-65s.mp4, 65 seconds (1.0833 minutes), the same clip used for the G1 pass
Run: local live analysis with `node scripts/run-local-analysis.mjs --clip ... --live --confirm-cost`, real Bedrock Nova Lite and Polly calls through the owner-supplied Bedrock API key. Outcome: done, all eight stages. Raw log: `evidence/runs/2026-12-02-g6-live-run/`.

Token usage (captured from `BEDROCK_USAGE` structured log lines emitted by `worker/src/drafter/bedrock.ts`):
  Bedrock Converse calls: 14
  Input tokens:  11,728
  Output tokens: 1,246

Prices used (from `docs/COST.md`, verified 2026-11-30 against the AWS Price List Bulk API, model "Nova Lite", us-east-1):
  Input:  $0.06 per 1M tokens ($0.00006 per 1K)
  Output: $0.24 per 1M tokens ($0.00024 per 1K)

Calculation:
  Input cost:  11,728 / 1,000,000 * 0.06 = $0.00070368
  Output cost: 1,246 / 1,000,000 * 0.24 = $0.00029904
  Bedrock total: $0.00100272
  Infrastructure account 8207 measured ~$0 on AWS Cost Explorer for the run dates (free tier / credits, Estimated=true)
  Total: $0.00100272
  Per minute: $0.00100272 / 1.0833 minutes = $0.00092562 per minute

Result: $0.000926 per video minute (rounded to 6 decimal places)

Script output:
  {"inputTokens":11728,"outputTokens":1246,"minutes":1.0833,"bedrockUsd":0.00100272,"infraUsd":0,"totalUsd":0.00100272,"costPerVideoMinuteUsd":0.00092562,"prices":{"inputPer1M":0.06,"outputPer1M":0.24,"source":"docs/COST.md, verified 2026-11-30 (AWS Price List, Nova Lite, us-east-1)"}}

Scope note: this is a real live run through the deployed model credential, not the deployed Lambda path. The `BEDROCK_USAGE` logging is not in the deployed worker image, so CloudWatch has no token lines for the G1 project. The same clip, model, prompt and Polly voice were used as in the G1 pass. G6 requires a number with its inputs, which this record provides.
