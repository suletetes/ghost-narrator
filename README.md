# Ghost Narrator

![Status: pre-alpha](https://img.shields.io/badge/status-pre--alpha-orange) ![License: MIT](https://img.shields.io/badge/license-MIT-blue) ![Node 22](https://img.shields.io/badge/node-22-green)

Ghost Narrator is a studio for audio description. An AI model drafts one description per shot of a video. A describer approves, edits, rejects or extends every line. A deterministic scheduler then places each approved line in the gaps between speech, read-aloud title cards and other cues, so no line collides with them.

> **Status: pre-alpha and not deployed.** The repository holds the specifications, the core scheduler, the WebVTT codec, the studio, the worker and MCP code, and AWS CDK stacks that synthesize. No real clip has run through the live pipeline, and nothing is deployed. Work that is not finished is labeled **Planned** or **Not done**, with the owner task id. The status of each item is in [`KNOWN-LIMITATIONS`](docs/KNOWN-LIMITATIONS.md).

## Contents

- [The scheduling guarantee](#the-scheduling-guarantee)
- [Who it is for](#who-it-is-for)
- [How it works](#how-it-works)
- [Repository layout](#repository-layout)
- [Getting started](#getting-started)
- [Quality gates](#quality-gates)
- [Security and accessibility](#security-and-accessibility)
- [Documentation](#documentation)
- [Contributing, security and license](#contributing-security-and-license)

## The scheduling guarantee

The claim is precise, and it is the only claim the project makes about scheduling:

> No description is ever scheduled on top of speech, on top of another description, or on top of a title card being read aloud, and every approved line fits its window or becomes a labeled pause.

The guarantee covers placement only. It says nothing about whether a description is accurate or sufficient. The product supports a WCAG 1.2.5 (audio description, prerecorded) workflow. It does not claim that any video or page conforms to WCAG.

## Category and competitive position

Kiroween 2026 category: **Frankenstein**. The app stitches together ffmpeg shot detection, Bedrock vision, OCR title cards, Polly audio measurement, a deterministic scheduler, a local MCP server and a human approval gate. The unexpected result is a description track that cannot collide with speech. It is a chimera with one precise guarantee.

The 2025 gallery had 747 projects. Dead tech revival, haunted interfaces and developer tools were the dominant clusters. Accessibility appeared in only a handful of entries, and no project targeted audio description. That white space is the reason this idea is worth building.

One pipeline has four entry points: the Booth studio, the browser scheduler widget, the Usher CLI and Kiro Power, and the Projectionist MCP server. The 2025 first place project proved a similar idea with two applications on one skeleton.

## Judge quick start

1. Open the home page and run the scheduler widget. It works in the browser with no login.
2. Open the labeled demo project to see cues, statuses and decisions. No upload is needed.
3. Use the invite code in the submission form to enter describer mode and approve a cue.

The two minute recording plan is in [`DEMO-SCRIPT`](docs/DEMO-SCRIPT.md).

## Who it is for

- **Describers** who want a first draft that they can check line by line.
- **Video producers and educators** who must publish audio description for short clips.
- **Accessibility reviewers** who need to see why each line sits where it does.

Sourced context. Each fact was fetched and read on 2026-11-15 and is labeled Verified (requirements section 0.2). Pages change, so the facts need a new fetch before the submission.

| Fact | Source |
|---|---|
| At least 2.2 billion people have a vision impairment | [World Health Organization fact sheet](https://www.who.int/news-room/fact-sheets/detail/blindness-and-visual-impairment) |
| WCAG 1.2.5 audio description (prerecorded) is level AA. WCAG 1.2.7 extended audio description (prerecorded) is level AAA | [SC 1.2.5](https://www.w3.org/WAI/WCAG22/Understanding/audio-description-prerecorded.html), [SC 1.2.7](https://www.w3.org/WAI/WCAG22/Understanding/extended-audio-description-prerecorded.html) and the levels in the [WCAG 2.2 quick reference](https://www.w3.org/WAI/WCAG22/quickref/) |
| There is no native browser support for `<track kind="descriptions">`. JavaScript polyfills exist | [W3C technique H96](https://www.w3.org/WAI/WCAG22/Techniques/html/H96), an advisory technique last reviewed September 2023 |
| The ADA Title II web rule compliance date for state and local government entities with a total population of 50,000 or more is 2027-04-26, after an interim final rule published in April 2026. The date for smaller entities is 2028-04-26 | [ADA.gov web rule first steps](https://www.ada.gov/resources/web-rule-first-steps/) |
| The European Accessibility Act has applied since 2025-06-28 | [Directive (EU) 2019/882, Article 31](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32019L0882) |

## How it works

![System overview: the Booth studio, AWS services, the worker container and local tools](docs/diagrams/svg/01-system-overview.svg)

The diagram is also available as [SVG](docs/diagrams/svg/01-system-overview.svg). In the SVG, click a box to highlight its connections.

The pipeline runs in eight worker stages. Each stage writes its record to DynamoDB, so a failed run keeps the stages it finished.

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

1. **Probe and detect.** ffmpeg reads the clip, finds shot cuts, finds black title-card spans, and maps speech and silence.
2. **Draft.** A vision model describes one keyframe per shot. A critic pass checks length and speculation. Title cards are read with OCR and become read-aloud blocks.
3. **Review.** A describer approves, edits, rejects or extends each cue. Only a person can change a status, and every decision is recorded.
4. **Measure and schedule.** Amazon Polly renders each approved cue, and the measured audio length sets its duration. The scheduler places cues in shot order with a margin on each side. A cue that does not fit is shifted within tolerance, marked as an extended pause, or left unplaced with a reason.
5. **Export.** The export contains WebVTT with `kind="descriptions"`, a sidecar JSON file that lists the pauses, and an optional audio mix. It contains approved and extended cues only.

The scheduler is deterministic code in `core/`. No model decides timing. Architecture details are in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Repository layout

| Path | Contents | Status |
|---|---|---|
| `core/` | Types, scheduler, WebVTT codec, cue lifecycle, export builder | Built. Property P4 is an expected failure for some seeds (ADR 0014, `evidence/pbt/`) |
| `apps/booth/` | Next.js studio: projects, upload, cue review, timeline, voice settings, export, labeled demo | Built and tested. Not deployed. Browser checks run against a mocked API. No live pipeline run is recorded |
| `apps/usher/` | CLI, Kiro hook and Kiro Power that find videos without a description track | `usher lint` is built and tested. The remaining parts are Planned (T-023) |
| `worker/` | Lambda container with ffmpeg: the eight stages, the mix, shorten and measure events | Built and tested with fake adapters. Not deployed (T-033). The container image is not built |
| `mcp/projectionist/` | Local MCP server with four tools: `detect_shots`, `detect_speech`, `extract_frames`, `read_title_cards` | Built and tested over stdio. Not run on a real clip |
| `infra/` | AWS CDK stacks: storage, data, worker, deploy role, budgets | `cdk synth` works with no AWS credentials. Nothing is deployed (T-033, owner) |
| `published/` | Public-domain or CC0 described films | Empty. Planned (T-026) |
| `evidence/` | Redacted run logs, property-test seeds, browser results | Contains only runs that happened |
| `tokens.css` | Design token source of truth for color, type, space, motion | Synced to `apps/booth/app/tokens.css` via `npm run tokens:sync` |
| `docs/` | Architecture, cost, runbook, ADRs, gate scorecard, diagrams | See [Documentation](#documentation) |
| `.kiro/` | Specs, steering, hooks, agents, Crew workflow and MCP settings | Present. Kept tracked on purpose |

## Getting started

### Prerequisites

- Node.js 22 (see `.nvmrc`). Node 20 stops the TypeScript scripts with a message that names the version.
- npm (bundled with Node 22).
- ffmpeg and ffprobe on the `PATH`, only for the media tests and the local analysis run. Those tests skip when the binaries are missing.

### Install and verify

```bash
nvm use
npm install
npm run typecheck
npm test
```

### Run the studio locally

Start the studio with `npm run dev --workspace @ghost-narrator/booth`.

Outside production, the Booth keeps data in memory when `DDB_TABLE` is not set. The live pipeline needs AWS resources that are not deployed. Setup details are in [`apps/booth/README.md`](apps/booth/README.md).

### Run the analysis locally

Run the analysis on a clip with `npm run analysis:local -- --clip path/to/clip.mp4`.

The default run uses fake adapters, so it makes no AWS call and has no cost. The report says so. A live run needs `--live --confirm-cost`. See the [local analysis section of the runbook](docs/RUNBOOK.md).

### Configuration

Set configuration through environment variables. [`.env.example`](.env.example) lists the names only, and it never holds values.

| Name | Used by | Purpose |
|---|---|---|
| `AWS_REGION` | Booth, worker, scripts | AWS region for every client |
| `BEDROCK_MODEL_ID` | Worker, Booth | Vision model id. It is never hardcoded |
| `BEDROCK_CHEAP_MODEL_ID` | Development | Cheaper model for tests and public generation |
| `POLLY_VOICE_IDS` | Worker, Booth | Comma-separated Neural voice ids that a project may use |
| `S3_BUCKET` | Booth, worker | Private media bucket |
| `DDB_TABLE` | Booth, worker | Single DynamoDB table |
| `WORKER_FUNCTION_NAME` | Booth | Lambda that runs the worker |
| `INVITE_CODE`, `DAILY_GENERATION_CAP` | Booth | Gate on public generation |
| `WORKER_IMAGE_URI`, `BUDGET_ALERT_EMAIL`, `GITHUB_REPOSITORY` | Infra (CDK) | Deploy-time settings. Values come from the owner |

## Quality gates

Run these checks before you open a pull request. Each command exits non-zero on failure.

| Command | Checks |
|---|---|
| `npm run lint` | ESLint over the repository |
| `npm run format:check` | Prettier formatting |
| `npm run typecheck` | TypeScript in every workspace, and the scripts |
| `npm test` | Vitest: unit, integration, property and browser-component tests |
| `npm run test:props` | Property tests P1, P2 and P7 at 10,000 runs with a fixed seed |
| `npm run style:check` | No em dash, en dash or banned phrases in text files |
| `npm run kiro:check` | `.kiro/` is not ignored by git |
| `npm run spec:check` | Requirement ids, decision ids, task graph and traceability |
| `npm run links:check` | Relative links and images resolve |
| `npm run ui:contrast` | Every token pair meets the contrast target |
| `npm run tokens:check` | The Booth token copy matches the specification |
| `npm run usher:lint` | Usher lints the repository for videos without a description track |

The last full run is recorded in [`docs/AUDIT-2026-11-15.md`](docs/AUDIT-2026-11-15.md). The CI pipeline runs most of these checks on every push and pull request.

![CI pipeline: file checks, then code checks](docs/diagrams/svg/10-ci-pipeline.svg)

The CI diagram is also available as [SVG](docs/diagrams/svg/10-ci-pipeline.svg).

## Security and accessibility

**Security.** Model output is parsed against a strict schema, and free text is rejected rather than repaired. Video text, OCR output and filenames are treated as data. The worker's IAM role has six grants and nothing else. The Booth reaches AWS through a Vercel OIDC role limited to the table, its bucket prefixes and the worker function. Deployment uses GitHub OIDC. No access key exists. Model rules go in the system field of each call, and a cue that holds instruction-like text is flagged for the reviewer. Presigned links expire after 300 seconds. The trust boundaries and the threats they address are described in [`docs/SECURITY-MODEL.md`](docs/SECURITY-MODEL.md).

**Accessibility.** The studio is checked against WCAG 2.2 AA with axe, with keyboard passes and a 320 px reflow check. Those checks are automated and partial. A screen reader pass and a human review are still Planned, and the project does not claim conformance. See [`docs/ACCESSIBILITY.md`](docs/ACCESSIBILITY.md).

## Documentation

| Document | Topic |
|---|---|
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Components, pipeline, interfaces and diagrams |
| [`docs/diagrams/svg/`](docs/diagrams/svg/01-system-overview.svg) | The 14 architecture diagrams as SVG, starting with the system overview |
| [`docs/SECURITY-MODEL.md`](docs/SECURITY-MODEL.md) | Trust boundaries, threats and data retention |
| [`docs/ACCESSIBILITY.md`](docs/ACCESSIBILITY.md) | Accessibility commitments and test plan |
| [`docs/TESTING.md`](docs/TESTING.md) | Test commands, layers and the ten core properties |
| [`docs/COST.md`](docs/COST.md) | Cost plan, labeled Verified or Assumption |
| [`docs/RUNBOOK.md`](docs/RUNBOOK.md) | Local analysis, deploy plan, rollback and teardown |
| [`docs/GATE.md`](docs/GATE.md) | Build-or-fall-back scorecard |
| [`docs/KNOWN-LIMITATIONS.md`](docs/KNOWN-LIMITATIONS.md) | What is not built, not verified or pending |
| [`docs/adr/`](docs/adr/README.md) | Architecture decision records |
| [`.kiro/specs/ghost-narrator/requirements.md`](.kiro/specs/ghost-narrator/requirements.md) | The requirements, the single source of requirement ids |
| [`.kiro/specs/ghost-narrator/tasks.md`](.kiro/specs/ghost-narrator/tasks.md) | Task list with owners and dates |
| [`KIRO_USAGE.md`](KIRO_USAGE.md) | How Kiro was used in this project, with the status of each item |
| [`DEMO-SCRIPT.md`](docs/DEMO-SCRIPT.md) | Two minute video plan for the submission |
| [`CHANGELOG.md`](CHANGELOG.md) | Notable changes |

Competition notes, audits and decision logs are local working files. They are gitignored and are not part of the public submission.

## Contributing, security and license

- Read [`CONTRIBUTING.md`](CONTRIBUTING.md) before you open a pull request. It lists the setup and the ground rules.
- Report a security issue as described in [`SECURITY.md`](SECURITY.md). Do not open a public issue for it.
- The project follows [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).
- Licensed under the MIT License. See [`LICENSE`](LICENSE). Third-party notices, including the AWS Architecture Icons used in the diagrams, are in [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
