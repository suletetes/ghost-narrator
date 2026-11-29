# Architecture

**Status:** Pre-alpha and deployed. Code exists for core, the worker, the Booth, the usher CLI, the projectionist MCP server and the CDK stacks. The Booth, worker and CDK stacks run against live AWS services, and real clips have gone through the full pipeline. See [`evidence/gate/BROWSER-SWEEP.md`](../evidence/gate/BROWSER-SWEEP.md). This file summarizes the design in `.kiro/specs/ghost-narrator/design.md`.

## Claim the architecture protects

> No description is ever scheduled on top of speech, on top of another description, or on top of a title card being read aloud, and every approved line fits its window or becomes a labeled pause.

The claim is about scheduling only. It says nothing about description quality. The product supports a WCAG 1.2.5 workflow and does not assert conformance (REQ-PRD-002).

## System view

```mermaid
flowchart LR
  subgraph Browser
    Booth[Booth studio<br/>Next.js on Vercel]
  end
  subgraph AWS
    S3[(S3<br/>video, frames, exports)]
    DDB[(DynamoDB<br/>projects, shots, cues,<br/>decisions, audit)]
    Worker[Lambda container<br/>ffmpeg worker]
    Bedrock[Amazon Bedrock<br/>vision model]
    Polly[Amazon Polly<br/>Neural voices]
  end
  Core[core<br/>scheduler, WebVTT,<br/>lifecycle]
  Booth -- presigned PUT --> S3
  Booth -- API routes --> DDB
  Booth -- imports --> Core
  Booth -- invoke --> Worker
  Worker --> S3
  Worker -- frames --> Bedrock
  Booth -- measure, render --> Polly
```

## Pipeline

The stage order is the one in `.kiro/specs/ghost-narrator/design.md` section 2.3, which is the single source. Title card OCR runs before drafting so the drafter receives the read-aloud blocks as context. The studio lists the analysis stages (everything up to the first schedule) in the order of REQ-STU-006.

```mermaid
flowchart TD
  A[Upload or published clip] --> B[ffprobe]
  B --> C[Shot detection]
  C --> D[Title card detection and OCR to read-aloud blocks]
  D --> E[Speech and silence map]
  E --> F[Keyframes per shot]
  F --> G[Vision draft per shot]
  G --> I[Critic pass]
  I --> J[Measure cue durations]
  J --> K[Human review gate]
  K --> L[Scheduler: approved and extended cues only]
  L --> K
  L --> M[Export WebVTT and optional audio mix]
```

| Stage | REQ ids | Owner task |
|---|---|---|
| Ingest | REQ-ING-001 to REQ-ING-004 | T-021 |
| Shots | REQ-SHT-001 to REQ-SHT-004 | T-021 |
| Title cards | REQ-TIT-001 to REQ-TIT-004 | T-021 |
| Speech map | REQ-SPC-001 to REQ-SPC-003 | T-021 (PC-T12) |
| Draft and critic | REQ-DRF-001, REQ-DRF-002, REQ-CRT-001 to REQ-CRT-003 | T-021 |
| Schedule | REQ-SCH-002 to REQ-SCH-014 | T-020 |
| Review | REQ-REV-001 to REQ-REV-016 | T-022 |
| Export | REQ-EXP-001 to REQ-EXP-008 | T-020, T-022 |

Each stage has code and tests in the repository. No pipeline run through the worker, Polly, S3 or Lambda is recorded. One Bedrock vision call is recorded in `evidence/gate/g5/`. Owner tasks are in `.kiro/specs/ghost-narrator/tasks.md`.

## Components

| Component | Folder | Role |
|---|---|---|
| core | `core/` | Pure TypeScript: types, scheduler, WebVTT codec, cue lifecycle. No I/O |
| Booth | `apps/booth/` | Next.js studio and API routes |
| Usher | `apps/usher/` | CLI, Kiro hook and Kiro Power that find videos without description tracks |
| Worker | `worker/` | Lambda container running ffmpeg |
| Projectionist MCP | `mcp/projectionist/` | Local MCP tools: `detect_shots`, `detect_speech`, `extract_frames`, `read_title_cards` |
| Infra | `infra/` | AWS CDK TypeScript stacks. Six stacks deployed in `us-east-1`, account 8207 |
| Published | `published/` | Public-domain or CC0 films with provenance |
| Evidence | `evidence/` | Redacted hook logs, property test seeds, Crew outputs |

## Design token flow

`tokens.css` at the repository root is the single source of truth for color, type, space, motion and layers. Vercel builds `apps/booth` with that folder as the root, so the build cannot import files outside it. `npm run tokens:sync` therefore writes a copy to `apps/booth/app/tokens.css` (the source without its Tailwind `@theme` mapping, which Booth does not use yet). `npm run tokens:check` fails when the copy differs, and `scripts/check-tokens.test.ts` covers the mutation case. Never edit the copy by hand. `apps/booth/app/globals.css` imports it and reads `--gn-*` variables only. Fonts are self-hosted through Fontsource packages and listed in `THIRD_PARTY_NOTICES.md`.

## Interfaces

External services sit behind interfaces so tests use fakes and the real service can change: `VisionDrafter`, `CueMeasurer`, `ProjectRepository`. See design.md section 3.2.

The scheduler runs after the review gate and again after each review decision. Draft and rejected cues never enter it (REQ-PRD-003).

## Cue lifecycle

A cue starts as `draft`. Only the review gate can move it to `approved`, `rejected` or `extended`. The scheduler and every export take approved cues only (REQ-PRD-003). See design.md section 5.

## Detection defaults (unverified)

These numbers come from tests on short clips during research. They are not claims about every video. Status: Assumption. The numbers come from the project brief. No clip name, command, log or date is stored under `evidence/`, and they were not re-measured in this repository (GAP-038). Re-run the four thresholds on a named clip and save the output before treating them as measured.

| Observation | Value |
|---|---|
| Scene threshold 0.08 | 163 false cuts in 120 s |
| Scene threshold 0.15 | 28 cuts |
| Scene threshold 0.25 | 17 cuts |
| Scene threshold 0.35 | 12 cuts |
| Near-duplicate cuts | cluster within 0.3 s, so cuts closer than about 1 s are merged |
| Nosferatu test clip | black spans of 2.3 s and 16.2 s were English title cards |
| 35-word title card | about 13 s to read at 160 words per minute, on screen about 16 s |

## Decisions

Recorded in `docs/adr/`. Open ones (D-004 to D-009) are in design.md section 13.

## Diagrams

The diagrams are SVG files in `docs/diagrams/svg/`. Each image links to its SVG for full resolution. Open the SVG in a browser and click a box, or focus it and press Enter, to highlight its connections.

### System overview

[![Ghost Narrator system overview](diagrams/svg/01-system-overview.svg)](diagrams/svg/01-system-overview.svg)

[SVG](diagrams/svg/01-system-overview.svg)

What the boxes are:

- Describer: reviews cues in the Booth. Every decision is a human decision.
- Booth studio: Next.js on Vercel. Its API routes read and write the single DynamoDB table and sign links to the media bucket. It never renders audio.
- Media bucket: private S3 bucket for the source clip, keyframes, title card frames, rendered cue audio, description cache and exports.
- App table: one DynamoDB table holding projects, cues, decisions (append only), analysis runs and stage records.
- Worker Lambda: container image with ffmpeg. It runs the eight analysis stages and the mix, shorten and measure events.
- Bedrock and Polly: the vision model for drafts, critic and OCR, and Neural voices for cue audio.
- Local tools: the Usher CLI lints HTML for missing description tracks. The Projectionist MCP server runs frame and speech tools for a local agent.

Solid lines are request and data paths. Dashed grey lines are background or optional work.

### Analysis pipeline

[![Analysis pipeline: eight stages in the worker](diagrams/svg/02-analysis-pipeline.svg)](diagrams/svg/02-analysis-pipeline.svg)

[SVG](diagrams/svg/02-analysis-pipeline.svg)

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

[![Worker and Booth permissions (least privilege)](diagrams/svg/03-worker-permissions.svg)](diagrams/svg/03-worker-permissions.svg)

[SVG](diagrams/svg/03-worker-permissions.svg)

The worker execution role has five grants and nothing else: S3 get and put on its own prefixes, S3 list on the media bucket (so a missing key returns 404, not 403), DynamoDB GetItem, PutItem and Query on the app table, Polly SynthesizeSpeech, and Bedrock InvokeModel on the configured model only.

The Booth role may invoke the worker function and no other function, and only when the owner sets BOOTH_ROLE_NAME. The worker refuses unknown event kinds, because IAM cannot limit an invoke to one event kind.

### Trust boundaries

[![Trust boundaries: what is checked before it is used](diagrams/svg/13-trust-boundaries.svg)](diagrams/svg/13-trust-boundaries.svg)

[SVG](diagrams/svg/13-trust-boundaries.svg)

Three kinds of input come from outside the trust boundary: the uploaded video (including its file name and metadata), text read from title cards and model output, and requests from the browser. Each passes a check before the scheduler and the exports use it: content-based probing and size limits for video, a strict schema for model output (free text is rejected, not repaired), and id and object key checks for browser requests. A refused request reaches no AWS call.

### Data layout

[![Data layout: one DynamoDB table and one private bucket](diagrams/svg/14-data-layout.svg)](diagrams/svg/14-data-layout.svg)

[SVG](diagrams/svg/14-data-layout.svg)

One DynamoDB table with string keys pk and sk. Each item keeps its record as JSON in body. Decisions are written once and never replaced, which keeps the audit trail append only. Large run output goes to the bucket under artifacts/, because a long clip can exceed the item size limit. The regeneration rules for each bucket prefix are in docs/SECURITY-MODEL.md.

