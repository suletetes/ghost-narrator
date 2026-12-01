# Architecture

This file summarizes the design in `.kiro/specs/ghost-narrator/design.md`. The Booth, worker and CDK stacks run against live AWS services. Real clips have gone through the full pipeline.

## Claim the architecture protects

> No description is ever scheduled on top of speech, on top of another description, or on top of a title card being read aloud, and every approved line fits its window or becomes a labeled pause.

The claim is about scheduling only. It says nothing about description quality. The product supports a WCAG 1.2.5 workflow and does not assert conformance (REQ-PRD-002).

## Four entry points

The same deterministic core (`core/`) is accessible through four surfaces:

| Surface | Role |
|---|---|
| **Booth studio** (https://ghost-narrator.vercel.app) | Full review, timeline and export workflow in Next.js |
| **Browser scheduler widget** | Runs the core in the browser with no login, from the home page |
| **Usher CLI and Kiro Power** | `usher lint` finds HTML pages with `<video>` elements missing a description track |
| **Projectionist MCP server** | Four tools for inspecting a clip locally before the worker runs |

One change to the scheduler reaches every surface.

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

The stage order is the one in `.kiro/specs/ghost-narrator/design.md` section 2.3, which is the single source. Title card OCR runs before drafting so the drafter receives the read-aloud blocks as context.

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

## Components

| Component | Folder | Role |
|---|---|---|
| core | `core/` | Pure TypeScript: types, scheduler, WebVTT codec, cue lifecycle. No I/O |
| Booth | `apps/booth/` | Next.js studio and API routes |
| Usher | `apps/usher/` | CLI, Kiro hook and Kiro Power that find videos without description tracks |
| Worker | `worker/` | Lambda container running ffmpeg through all eight stages |
| Projectionist MCP | `mcp/projectionist/` | Local MCP tools: `detect_shots`, `detect_speech`, `extract_frames`, `read_title_cards` |
| Infra | `infra/` | AWS CDK TypeScript stacks. Six stacks deployed in `us-east-1` |
| Evidence | `evidence/` | Redacted hook logs, property test seeds, Crew outputs |

## Deterministic scheduler

The scheduler is pure TypeScript in `core/src/scheduler.ts`. It receives gaps, cues with measured audio durations, and configuration. It produces placed, unplaced and extended cues. It has no I/O, no side effects and no randomness.

Ten properties verified with fast-check at 10,000 runs each govern its behavior. Property P4 failed under the original greedy algorithm. The fix is an exact dynamic program (ADR 0014). No test was softened. The seed and shrunk counterexample are in `evidence/pbt/`.

## Design token flow

`tokens.css` at the repository root is the single source of truth for color, type, space, motion and layers. `npm run tokens:sync` writes a copy to `apps/booth/app/tokens.css`. `npm run tokens:check` fails when the copy differs. Never edit the copy by hand.

## Interfaces

External services sit behind interfaces so tests use fakes and the real service can change: `VisionDrafter`, `CueMeasurer`, `ProjectRepository`. See design.md section 3.2.

The scheduler runs after the review gate and again after each review decision. Draft and rejected cues never enter it (REQ-PRD-003).

## Cue lifecycle

A cue starts as `draft`. Only the review gate can move it to `approved`, `rejected` or `extended`. The scheduler and every export take approved cues only (REQ-PRD-003). See design.md section 5.

## Detection settings (Assumption)

These numbers come from tests on short clips during research. They are not claims about every video. Status: Assumption. No clip name, command, log or date is stored under `evidence/`, and they were not re-measured in this repository (GAP-038). Re-run the thresholds on a named clip and save the output before treating them as measured.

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

Recorded in `docs/adr/`.

## Diagrams

The diagrams are SVG files in `docs/diagrams/svg/`. Each image links to its SVG for full resolution.

### System overview

[![Ghost Narrator system overview](diagrams/svg/01-system-overview.svg)](diagrams/svg/01-system-overview.svg)

[SVG](diagrams/svg/01-system-overview.svg)

### Analysis pipeline

[![Analysis pipeline: eight stages in the worker](diagrams/svg/02-analysis-pipeline.svg)](diagrams/svg/02-analysis-pipeline.svg)

[SVG](diagrams/svg/02-analysis-pipeline.svg)

### Worker and Booth permissions

[![Worker and Booth permissions (least privilege)](diagrams/svg/03-worker-permissions.svg)](diagrams/svg/03-worker-permissions.svg)

[SVG](diagrams/svg/03-worker-permissions.svg)

### Trust boundaries

[![Trust boundaries: what is checked before it is used](diagrams/svg/13-trust-boundaries.svg)](diagrams/svg/13-trust-boundaries.svg)

[SVG](diagrams/svg/13-trust-boundaries.svg)

### Data layout

[![Data layout: one DynamoDB table and one private bucket](diagrams/svg/14-data-layout.svg)](diagrams/svg/14-data-layout.svg)

[SVG](diagrams/svg/14-data-layout.svg)
