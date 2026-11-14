# @ghost-narrator/worker

A Lambda container image that runs ffmpeg for media analysis on short clips.

Status: pre-alpha. The pipeline, the Lambda entry point and the DynamoDB adapter are in `src/` and are tested with fakes and scripted clients. No image is built, and nothing is deployed. No real Bedrock, Polly, S3, DynamoDB or ffmpeg call has been made.

## Modules

| Area | Files | Status |
| --- | --- | --- |
| ffprobe metadata | `src/ffmpeg/probe.ts` | Built. Parser tested on fixtures. The binary test is skipped without ffmpeg. |
| Shots: scene filter and merge | `src/ffmpeg/scenes.ts`, `src/handler.ts` | Built |
| Title cards: blackdetect and luma | `src/ffmpeg/black.ts`, `src/titles.ts` | Built |
| Speech map: silencedetect | `src/ffmpeg/silence.ts` | Built |
| Keyframes | `src/ffmpeg/keyframes.ts` | Built |
| Drafter: Bedrock Converse | `src/drafter/` | Built. Model id from `BEDROCK_MODEL_ID`. Real call not made. |
| Critic | `src/drafter/critic.ts` | Built |
| Measure: Polly | `src/measure/` | Built. Voices from `POLLY_VOICE_IDS`. Real call not made. |
| Frame description cache | `src/cache.ts` | Built, kept in the object store |
| Analysis handler (stages 1 to 8) | `src/handler.ts` | Built. Tested with fakes. |
| Lambda entry point (analysis, mix, shorten, measure events) | `src/lambda.ts`, `src/mix.ts`, `src/shorten.ts` | Built (task T-025). Tested with fakes. Not deployed. |
| DynamoDB repository and Booth publisher | `src/repository.ts`, `src/publish.ts` | Built (task T-025). Tested with a fake DynamoDB client. |
| Container image | `Dockerfile` | Written, not built. `FFMPEG_IMAGE` must be supplied by the owner. |

The worker imports the core package, so the image build uses the repository root as its context.

Lambda allows 15 minutes per invocation, so the worker targets short clips only (180 s, Assumption A-10).
