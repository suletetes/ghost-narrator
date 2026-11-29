# G5 run log: vision call from the maintainer's Bedrock account

- Result: one Bedrock Converse call succeeded (HTTP 200) and returned a description of the input image. G5 gate: not passed; the account id is redacted in this record, so the owner still needs to confirm the account belongs to the maintainer before the Pass cell is set.
- Date (UTC) of saved call: 2026-11-13T13:12:23Z
- Region: us-east-1 (Bedrock runtime endpoint)
- Model id: amazon.nova-lite-v1:0 (chosen as the lowest-cost multimodal Bedrock model; set BEDROCK_MODEL_ID to this value for the run)
- Auth: Bedrock API key sent as a bearer token. The key is not stored in this repo or in any file in this folder.
- Model list check before the call: HTTP 200, and amazon.nova-lite-v1:0 is listed.
- Request: Converse API, one PNG (64x64, generated locally, `input-test-image.png`) plus one text prompt, `maxTokens` 100.
- Response: HTTP 200, `stopReason` end_turn. Request id is in `converse-headers.txt`. Account id is redacted.
- Usage: 538 input tokens, 12 output tokens, 550 total.
- Output text: "The image shows a red square with a white background."
- Estimated cost per call: about $0.000035 at the list price of $0.06 per 1M input and $0.24 per 1M output tokens (LiteLLM, Nov 2026). Confirm against the Bedrock bill, which is the source for G6.
- Note: a first identical call at 2026-11-13T13:12:04Z also returned HTTP 200 and output "The image depicts a red square on a white background." Its files were not saved because the sandbox temp directory was lost. This saved run is the second call.
- Account id and key are removed from all files in this folder.
