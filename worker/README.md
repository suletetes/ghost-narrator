# @ghost-narrator/worker

A Lambda container image that runs ffmpeg for media analysis on short clips.

Status: pre-alpha and deployed. The pipeline, the Lambda entry point and the DynamoDB adapter are in `src/` and are tested with fakes and scripted clients. The container image is deployed in AWS account 8207 with static ffmpeg 7.0.2, and live runs have made real Bedrock, Polly, S3, DynamoDB and ffmpeg calls. See `evidence/gate/BROWSER-SWEEP.md`.

## Modules

| Area | Files | Status |
| --- | --- | --- |
| ffprobe metadata | `src/ffmpeg/probe.ts` | Built. Parser tested on fixtures. The binary test is skipped without ffmpeg. |
| Shots: scene filter and merge | `src/ffmpeg/scenes.ts`, `src/handler.ts` | Built |
| Title cards: blackdetect and luma | `src/ffmpeg/black.ts`, `src/titles.ts` | Built |
| Speech map: silencedetect | `src/ffmpeg/silence.ts` | Built |
| Keyframes | `src/ffmpeg/keyframes.ts` | Built |
| Drafter: Bedrock Converse | `src/drafter/` | Built and deployed. Model id from `BEDROCK_MODEL_ID`; the key is supplied as `AWS_BEARER_TOKEN_BEDROCK` in the Lambda environment |
| Critic | `src/drafter/critic.ts` | Built |
| Measure: Polly | `src/measure/` | Built and deployed. Voices from `POLLY_VOICE_IDS`; verified through a live cue edit and an audio mix export |
| Frame description cache | `src/cache.ts` | Built, kept in the object store |
| Analysis handler (stages 1 to 8) | `src/handler.ts` | Built. Tested with fakes. |
| Lambda entry point (analysis, mix, shorten, measure events) | `src/lambda.ts`, `src/mix.ts`, `src/shorten.ts` | Built (task T-025) and deployed. Analysis, mix and measure verified live |
| DynamoDB repository and Booth publisher | `src/repository.ts`, `src/publish.ts` | Built (task T-025). Tested with a fake DynamoDB client. |
| Container image | `Dockerfile` | Built and pushed to ECR as `ghost-narrator-worker:latest`, based on `ffmpeg-static` 7.0.2. Final digest is recorded in `docs/GATE.md` |

The worker imports the core package, so the image build uses the repository root as its context.

Lambda allows 15 minutes per invocation, so the worker targets short clips only (180 s, Assumption A-10).

## Local run

`npm run analysis:local` runs the analysis pipeline on a local video through `worker/src/local-run.ts` and `scripts/run-local-analysis.mjs`, without AWS deployment.

## Diagrams

The diagrams are SVG files in `docs/diagrams/svg/`. Each image links to its SVG for full resolution. Open the SVG in a browser and click a box, or focus it and press Enter, to highlight its connections.

### Analysis pipeline

[![Analysis pipeline: eight stages in the worker](../docs/diagrams/svg/02-analysis-pipeline.svg)](../docs/diagrams/svg/02-analysis-pipeline.svg)

[SVG](../docs/diagrams/svg/02-analysis-pipeline.svg)

The Booth starts one asynchronous invoke. The worker runs stages 1 to 8 in order (design section 2.3):

1. probe: ffprobe reads duration, codecs, frame rate and size.
2. shots: ffmpeg scene cuts, merged when closer than 1 second.
3. title cards: black spans and luma samples. Each card is read by OCR through Bedrock, and the text becomes a read-aloud block.
4. speech map: silencedetect finds the speech and gaps.
5. drafts: one keyframe per shot goes to the vision model. Results are cached by image hash.
6. critic: a second model call checks length and speculation.
7. measure: Polly renders each cue and the worker measures its audio length with ffprobe.
8. schedule: the core scheduler places the cues and publishes the cues and timeline to DynamoDB.

Each stage writes its stage record to DynamoDB, so a failed run keeps the stages it finished.

### Worker and Booth permissions

[![Worker and Booth permissions (least privilege)](../docs/diagrams/svg/03-worker-permissions.svg)](../docs/diagrams/svg/03-worker-permissions.svg)

[SVG](../docs/diagrams/svg/03-worker-permissions.svg)

The worker execution role has six grants and nothing else: S3 get and put on its own prefixes, S3 list on the media bucket (so a missing key returns 404, not 403), DynamoDB GetItem, PutItem and Query on the app table, Polly SynthesizeSpeech, Bedrock InvokeModel on the configured model, and `sqs:SendMessage` on `WorkerFailureQueue`.

The Booth role may invoke the worker function and no other function, and only when the owner sets BOOTH_ROLE_NAME. The worker refuses unknown event kinds, because IAM cannot limit an invoke to one event kind.

