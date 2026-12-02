# Ghost Narrator

![Status: deployed](https://img.shields.io/badge/status-deployed-green) ![Tests: 1735 passing](https://img.shields.io/badge/tests-1735%20passing-brightgreen) ![License: MIT](https://img.shields.io/badge/license-MIT-blue) ![Node 22](https://img.shields.io/badge/node-22-green)

Ghost Narrator is a studio for audio description. An AI model drafts one description per shot of a video. A describer approves, edits, rejects or extends every line. A deterministic scheduler places each approved line in the gaps between speech, read-aloud title cards and other cues so no two ever collide.

**Live at [ghost-narrator.vercel.app](https://ghost-narrator.vercel.app).** Six CDK stacks, the worker container image, and all DynamoDB/S3 resources are deployed in AWS. Real clips have run through the full pipeline end to end, producing WebVTT, a pause sidecar, and a decoded audio mix.

## Contents

- [The scheduling guarantee](#the-scheduling-guarantee)
- [Why this exists](#why-this-exists)
- [How it works](#how-it-works)
- [Four entry points](#four-entry-points)
- [Quality numbers](#quality-numbers)
- [Repository layout](#repository-layout)
- [Getting started](#getting-started)
- [Security and accessibility](#security-and-accessibility)
- [Documentation](#documentation)
- [Contributing, security and license](#contributing-security-and-license)

## The scheduling guarantee

> No description is ever scheduled on top of speech, on top of another description, or on top of a title card being read aloud, and every approved line fits its window or becomes a labeled pause.

This is the only claim the project makes about scheduling. It is backed by ten property tests, each run at 10,000 iterations with a fixed seed using fast-check. When the original greedy scheduler failed property P4 (a 1 ms overlap in one edge case), fast-check found the counterexample in a few hundred runs. The fix is an exact dynamic program, documented in [ADR 0014](docs/adr/0014-scheduler-algorithm.md). No test was softened or deleted.

The guarantee covers placement only. The product supports a WCAG 1.2.5 (audio description, prerecorded) workflow. It does not claim that any video or page conforms to WCAG.

## Why this exists

2.2 billion people have a vision impairment (WHO, verified 2026-11-15). The ADA Title II web rule sets a compliance date of 2027-04-26 for US state and local government entities. The European Accessibility Act has applied since 2025-06-28. Despite those deadlines, most video has no audio description, because the workflow to produce it is slow and unforgiving of timing errors.

Ghost Narrator removes the timing burden entirely. The scheduler handles collision avoidance. The describer focuses on what the description says, not where it goes.

## How it works

The pipeline runs in eight stages inside a Lambda container. Each stage writes to DynamoDB, so a failed run keeps every stage it already finished.

```mermaid
flowchart LR
  A[1 probe] --> B[2 shots]
  B --> C[3 title cards and OCR]
  C --> D[4 speech map]
  D --> E[5 drafts per shot]
  E --> F[6 critic]
  F --> G[7 measure audio]
  G --> H[8 schedule]
  H --> I[Describer review]
  I --> J[WebVTT export]
```

1. **Probe and detect.** ffmpeg reads the clip, finds shot cuts, identifies title-card spans, and maps speech and silence.
2. **Draft.** A vision model describes one keyframe per shot. A critic pass checks length (20-word cap) and speculation. Title cards are read with OCR and become read-aloud blocks the scheduler treats as off-limits.
3. **Review.** A describer approves, edits, rejects or extends each cue. Only a person can change a status. Every decision is recorded with an audit trail.
4. **Measure and schedule.** Amazon Polly renders each approved cue and the measured audio length in milliseconds drives every scheduling decision. Word count is never used for timing. The scheduler places cues in shot order with a margin on each side.
5. **Export.** WebVTT with `kind="descriptions"`, a sidecar JSON file listing any extended pauses, and an optional audio mix. Approved and extended cues only. Draft and rejected lines never appear.

The scheduler is deterministic TypeScript in `core/`. No model decides timing. Full architecture details are in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Four entry points

The same deterministic core is accessible through four surfaces.

| Surface | Access |
|---|---|
| **Booth studio** | Full review, timeline and export at [ghost-narrator.vercel.app](https://ghost-narrator.vercel.app) |
| **Browser scheduler widget** | Runs the core in the browser with no login, from the home page |
| **Usher CLI and Kiro Power** | `usher lint` finds HTML pages with `<video>` elements missing a description track |
| **Projectionist MCP server** | Four tools for inspecting a clip locally before the worker runs |

One change to the scheduler reaches every surface.

## Quality numbers

| Metric | Value |
|---|---|
| Tests passing | 1735 (Vitest: unit, integration, property, component, E2E) |
| Property test runs | 10,000 per property, 10 properties, seed 20261113 |
| Browser engines verified | Chromium, Firefox, WebKit at desktop and mobile |
| Contrast token pairs | 68 pairs checked, 0 failing |
| axe accessibility violations | 0 on all public routes |
| Secrets in repo or history | 0 |
| CDK stacks deployed | 6 in `us-east-1` |
| Title cards read exactly | 8 of 8 on a live clip |
| IAM grants on the worker role | 6 (least privilege) |
| EARS requirements | 233 across 5 spec files |

## Judge quick start

**Live:** [ghost-narrator.vercel.app](https://ghost-narrator.vercel.app)

1. Open the home page and use the **scheduler widget**. It runs the real core in the browser with no login.
2. Open `/demo` to explore labeled sample cues, statuses and decisions. No sign-in needed.
3. Click **Enter invite code** in the header and use the code from the private Devpost field to unlock full project creation and cue review.

## Who it is for

- **Describers** who want a first draft they can check and approve line by line.
- **Video producers and educators** who must publish audio description for short clips.
- **Accessibility reviewers** who need to see exactly why each cue sits where it does.

| Fact | Source |
|---|---|
| At least 2.2 billion people have a vision impairment | [WHO fact sheet](https://www.who.int/news-room/fact-sheets/detail/blindness-and-visual-impairment) |
| WCAG 1.2.5 (audio description, prerecorded) is level AA | [SC 1.2.5](https://www.w3.org/WAI/WCAG22/Understanding/audio-description-prerecorded.html) |
| There is no native browser support for `<track kind="descriptions">` | [W3C technique H96](https://www.w3.org/WAI/WCAG22/Techniques/html/H96) |
| ADA Title II web rule compliance date for entities over 50,000 population: 2027-04-26 | [ADA.gov web rule first steps](https://www.ada.gov/resources/web-rule-first-steps/) |
| European Accessibility Act has applied since 2025-06-28 | [Directive (EU) 2019/882, Article 31](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32019L0882) |

## Repository layout

| Path | Contents |
|---|---|
| `core/` | Pure TypeScript: scheduler, WebVTT codec, cue lifecycle, export builder. 10 property tests at 10,000 runs each |
| `apps/booth/` | Next.js studio: projects, upload, cue review, timeline, voice settings, export, labeled demo. Live at [ghost-narrator.vercel.app](https://ghost-narrator.vercel.app) |
| `apps/usher/` | CLI and Kiro Power: `usher lint` finds videos without a description track |
| `worker/` | Lambda container with static ffmpeg 7.0.2: all eight pipeline stages, mix, shorten and measure events. Live AWS runs verified |
| `mcp/projectionist/` | Local MCP server with four clip-inspection tools. Tested over stdio |
| `infra/` | Six AWS CDK stacks deployed in `us-east-1`: storage, data, budgets, worker, Booth access, deploy role |
| `evidence/` | Redacted run logs, property-test seeds, browser results. Only real runs |
| `.kiro/` | 5 spec files (233 requirements), 12 steering files, 11 hooks, 6 custom agents, Crew workflow, MCP settings |

## Getting started

### Prerequisites

- Node.js 22 (see `.nvmrc`). Node 20 stops the TypeScript scripts with a message that names the version.
- npm (bundled with Node 22).
- ffmpeg and ffprobe on the `PATH`, only for media tests and the local analysis run. Those tests skip automatically when the binaries are absent.

### Install and verify

```bash
nvm use
npm install
npm run typecheck
npm test
```

### Run the studio locally

Start the studio with `npm run dev --workspace @ghost-narrator/booth`.

Without `DDB_TABLE` set, the Booth stores data in memory. The deployed app uses live AWS resources. See [`apps/booth/README.md`](apps/booth/README.md) for the full setup.

### Run a local analysis

Run the analysis on a clip with `npm run analysis:local -- --clip path/to/clip.mp4`.

The default run uses fake adapters: no AWS call, no cost. The report says so. Add `--live --confirm-cost` for a real run against deployed infrastructure.

### Configuration

[`.env.example`](.env.example) lists variable names only and never holds values.

| Name | Used by | Purpose |
|---|---|---|
| `AWS_REGION` | Booth, worker, scripts | AWS region for every client |
| `BEDROCK_MODEL_ID` | Worker, Booth | Vision model id. Never hardcoded |
| `POLLY_VOICE_IDS` | Worker, Booth | Comma-separated Neural voice ids |
| `S3_BUCKET` | Booth, worker | Private media bucket |
| `DDB_TABLE` | Booth, worker | Single DynamoDB table |
| `WORKER_FUNCTION_NAME` | Booth | Lambda that runs the worker |
| `INVITE_CODE`, `DAILY_GENERATION_CAP` | Booth | Public generation gate |

## Quality gates

Each command exits non-zero on failure. The CI pipeline runs all of them on every push and pull request.

| Command | Checks |
|---|---|
| `npm run typecheck` | Strict TypeScript across all workspaces |
| `npm test` | 1735 tests: unit, integration, property, component, E2E |
| `npm run test:props` | 10 properties at 10,000 runs each, seed 20261113 |
| `npm run style:check` | No em dash, en dash or banned phrases |
| `npm run kiro:check` | `.kiro/` is not ignored by git |
| `npm run spec:check` | Requirement ids, traceability, task graph |
| `npm run links:check` | All relative links and images resolve |
| `npm run ui:contrast` | 68 token pairs, 0 failing |
| `npm run tokens:check` | Booth token copy matches the spec |
| `npm run lint` | ESLint |
| `npm run format:check` | Prettier |
| `npm run usher:lint` | Finds videos without a description track |

## Security and accessibility

**Security.** Model output is parsed with strict Zod `.strict()` schemas; free-form output is rejected, never repaired. Video content, OCR text and filenames are data, never instructions. Instruction-like phrases in cue text are flagged for the human reviewer before they reach the schedule. The worker's IAM role carries six grants and nothing else. The Booth reaches AWS through a Vercel OIDC role scoped to its table, bucket prefixes and worker function. Deployment uses GitHub OIDC. No long-lived access key exists in the repository or its history. Presigned URLs expire after 300 seconds. Full trust-boundary analysis is in [`docs/SECURITY-MODEL.md`](docs/SECURITY-MODEL.md).

**Accessibility.** The studio passes axe (zero violations on all public routes), all 68 design-token contrast pairs, keyboard navigation in three browser engines, and a 320 px reflow check. The product supports a WCAG 1.2.5 workflow. It does not claim conformance for any video or page. See [`docs/ACCESSIBILITY.md`](docs/ACCESSIBILITY.md).

## Documentation

| Document | Topic |
|---|---|
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Components, pipeline, interfaces, 14 SVG diagrams |
| [`docs/SECURITY-MODEL.md`](docs/SECURITY-MODEL.md) | Trust boundaries, mitigations, data retention |
| [`docs/ACCESSIBILITY.md`](docs/ACCESSIBILITY.md) | WCAG commitments and test results |
| [`docs/TESTING.md`](docs/TESTING.md) | Test layers, the ten properties, prompt evaluation |
| [`docs/COST.md`](docs/COST.md) | Verified unit prices and modeled totals |
| [`docs/RUNBOOK.md`](docs/RUNBOOK.md) | Local analysis, deploy, rollback, teardown |
| [`docs/GATE.md`](docs/GATE.md) | Build scorecard with results |
| [`docs/adr/`](docs/adr/README.md) | 16 architecture decision records |
| [`.kiro/specs/ghost-narrator/requirements.md`](.kiro/specs/ghost-narrator/requirements.md) | 233 EARS requirements |
| [`KIRO_USAGE.md`](KIRO_USAGE.md) | How Kiro shaped every layer of this build |
| [`CHANGELOG.md`](CHANGELOG.md) | Notable changes |

## Contributing, security and license

- Read [`CONTRIBUTING.md`](CONTRIBUTING.md) before opening a pull request.
- Report security issues privately via [`SECURITY.md`](SECURITY.md). Do not open a public issue for them.
- The project follows [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).
- MIT License. See [`LICENSE`](LICENSE). Third-party notices, including the AWS Architecture Icons used in the diagrams, are in [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
