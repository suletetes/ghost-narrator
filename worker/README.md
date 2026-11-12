# @ghost-narrator/worker

A Lambda container image that runs ffmpeg for media analysis on short clips.

Status: pre-alpha. No image is built and nothing is deployed. The only code is `src/transition.ts`, an authorized review transition handler over an injected repository. No HTTP route, DynamoDB client or Lambda entry exists yet.

## Planned

| Item | Status | Owner |
| --- | --- | --- |
| ffprobe metadata | Planned | `.kiro/specs/projectionist-core` |
| Shot detection with the ffmpeg scene filter, merging cuts closer than about 1 s | Planned | `.kiro/specs/projectionist-core` |
| Title card detection with blackdetect plus luma | Planned | `.kiro/specs/projectionist-core` |
| Speech and silence map with silencedetect | Planned | `.kiro/specs/projectionist-core` |
| Keyframe extraction per shot | Planned | `.kiro/specs/projectionist-core` |

Lambda allows 15 minutes per invocation, so the worker targets short clips only.
