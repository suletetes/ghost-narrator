# Ghost Narrator

![Status: pre-alpha](https://img.shields.io/badge/status-pre--alpha-orange) ![License: MIT](https://img.shields.io/badge/license-MIT-blue) ![Node 22](https://img.shields.io/badge/node-22-green)

A studio where AI drafts audio description from video frames, a human describer approves every line, and a scheduler places each approved line so it never collides with speech, other cues, or title cards read aloud.

> **Status: pre-alpha, not deployed.** The repository holds the specifications, steering, the core library (scheduler, WebVTT, lifecycle), the Booth studio code with browser checks on a mocked API, the worker and MCP code, and AWS CDK stacks that synthesize. Nothing is deployed. No real clip has been run through the pipeline, and no demo bundle from a real run exists. Unbuilt or unrun items are labeled Planned or Not done with an owner. The gate results are in [`docs/GATE.md`](docs/GATE.md), and the Kiro usage record is in [`KIRO_USAGE.md`](KIRO_USAGE.md).

## The claim

> No description is ever scheduled on top of speech, on top of another description, or on top of a title card being read aloud, and every approved line fits its window or becomes a labeled pause.

The claim is about scheduling. It says nothing about whether a description is good or sufficient. Ghost Narrator supports a WCAG 1.2.5 workflow. It does not claim that any video or page conforms to WCAG.

## Problem and audience

Audio description narrates what is on screen for people who cannot see it. Writing it by hand and placing it between lines of dialogue is slow.

Audience: describers, video producers, educators and accessibility teams who need to produce audio description for short clips, and blind and low-vision viewers who use it.

Sourced context (not yet re-fetched. Retrieval dates are pending, Assumption A-23. The same rows are in `.kiro/specs/ghost-narrator/requirements.md` section 0.2):

| Fact | Source |
|---|---|
| At least 2.2 billion people have a vision impairment | [World Health Organization fact sheet](https://www.who.int/news-room/fact-sheets/detail/blindness-and-visual-impairment) |
| WCAG 1.2.5 audio description (prerecorded) is level AA. WCAG 1.2.7 extended audio description (prerecorded) is level AAA | [SC 1.2.5](https://www.w3.org/WAI/WCAG22/Understanding/audio-description-prerecorded.html) and [SC 1.2.7](https://www.w3.org/WAI/WCAG22/Understanding/extended-audio-description-prerecorded.html) |
| There is no native browser support for `<track kind="descriptions">`. JavaScript polyfills exist | [W3C technique H96](https://www.w3.org/WAI/WCAG22/Techniques/html/H96), an advisory technique last reviewed September 2023 |
| The ADA Title II web rule compliance date for state and local government entities with a total population of 50,000 or more is 2027-04-26, after an interim final rule published in April 2026. The date for smaller entities is 2028-04-26 | [ADA.gov web rule first steps](https://www.ada.gov/resources/web-rule-first-steps/) |
| The European Accessibility Act has applied since 2025-06-28 | [Directive (EU) 2019/882, Article 32](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32019L0882) |

## How it works

```mermaid
flowchart LR
  A[Clip] --> B[Shots, title cards,<br/>speech map]
  B --> C[AI draft per shot]
  C --> D[Human review gate]
  D --> E[Scheduler]
  E --> F[WebVTT export]
```

1. Detect shots, title cards and speech with ffmpeg.
2. A vision model drafts one line per shot. Title cards are read with OCR into read-aloud blocks.
3. A describer approves, edits, rejects or extends each line. Nothing unapproved goes further.
4. The scheduler places approved lines in gaps. A line that does not fit is shifted, shortened, marked as an extended pause, or left unplaced for a human.
5. Export WebVTT (`kind="descriptions"`) and optionally an audio mix.

Full architecture: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

```mermaid
flowchart LR
  Booth[Booth<br/>Next.js on Vercel] --> S3[(S3)]
  Booth --> DDB[(DynamoDB)]
  Booth --> Worker[Lambda container<br/>ffmpeg]
  Worker --> Bedrock[Amazon Bedrock]
  Booth --> Polly[Amazon Polly]
  Booth --> Core[core<br/>scheduler, WebVTT]
```

## Repository layout

| Path | Contents | Status |
|---|---|---|
| `core/` | Types, scheduler, WebVTT codec, cue lifecycle, export builder | Built. The scheduler uses exact dynamic programming (ADR 0014). Property P4 is recorded as an expected failure with a fixed seed. It fails for other seeds (`evidence/pbt/`) |
| `apps/booth/` | Next.js studio | Projects, upload, cue review, timeline, voice settings, export and a labelled demo sample. Not deployed. Browser checks (20 Playwright tests, axe) run against a mocked API. The run recorded in `evidence/a11y/README.md` passed all 20. No live pipeline run is recorded |
| `apps/usher/` | CLI, Kiro hook and Kiro Power for videos without description tracks | The `usher:lint` command and its tests exist. Other parts are Planned (T-023) |
| `worker/` | Lambda container running ffmpeg | Code and tests exist. ffmpeg is not installed here, so media tests skip. No real clip run. Deployment is not done (T-033) |
| `mcp/projectionist/` | Local MCP server | Four tools, tested over stdio. Enabled in `.kiro/settings/mcp.json`. Not run on a real clip |
| `infra/` | AWS CDK | Stacks for storage, data, worker, budgets and GitHub OIDC. `cdk synth` works with no AWS credentials. Nothing is deployed (T-033, owner) |
| `published/` | Public-domain or CC0 described films | Empty. Print rights are an open owner decision. Planned (T-026) |
| `evidence/` | Redacted logs, test seeds, Crew outputs | Script runs, property runs, a Bedrock vision call and a browser run exist. No Kiro hook or Crew run is recorded |
| `docs/` | Architecture, cost, runbook, ADRs, gate | See below |
| `.kiro/` | Specs, steering, hooks, agents, Crew, MCP settings | Present |
| `ghost-narrator-ui/` | UI specification, design tokens, audit prompt, [Stitch prompt pack](ghost-narrator-ui/STITCH_PROMPT.md) | Present. The Booth reads a synced copy of `tokens.css` (`npm run tokens:sync`, checked by `npm run tokens:check`). Screen review against the UI prompt is open (T-022) |

## Quick start for contributors

```bash
nvm use
npm install
npm run typecheck
npm test
npm run style:check
npm run kiro:check
npm run spec:check
npm run links:check
npm run ui:contrast
```

The Booth studio starts locally with `npm run dev --workspace @ghost-narrator/booth`. Without `DDB_TABLE`, outside production, it keeps data in memory. The live pipeline needs AWS resources that are not deployed. See [`apps/booth/README.md`](apps/booth/README.md) and [`CONTRIBUTING.md`](CONTRIBUTING.md).

## Stack

| Layer | Choice |
|---|---|
| Language | TypeScript strict, Node 22, npm workspaces |
| Web | Next.js 16 App Router, React 19, plain CSS with `--gn-*` tokens (ADR 0013, Proposed), on Vercel |
| Models | Amazon Bedrock vision (model id from `BEDROCK_MODEL_ID`), Amazon Polly Neural |
| Storage and data | S3, DynamoDB on-demand |
| Worker | Lambda container image with ffmpeg |
| Infra | AWS CDK TypeScript (aws-cdk-lib 2.277.0). IAM roles with OIDC, no access keys |
| Tests | Vitest, fast-check, Testing Library with jsdom, axe, Playwright |

## Roadmap

| Date | Milestone | Task |
|---|---|---|
| 2026-11-13 | Gate: build or fall back ([`docs/GATE.md`](docs/GATE.md), packets in [`docs/GATE-TASKS.md`](docs/GATE-TASKS.md)) | T-014 to T-018 |
| Nov 14 to Nov 20 | Core: scheduler, WebVTT, lifecycle, ten properties | T-020 |
| Nov 16 to Nov 24 | Worker and Bedrock drafter | T-021 |
| Nov 20 to Nov 29 | Booth studio and demo mode | T-022, T-026 |
| Nov 28 to Dec 1 | Security, accessibility, cost controls, deploy | T-030 to T-033 |
| Dec 1 to Dec 2 | Demo video and write-up | T-034 to T-037 |
| 2026-12-03 | Submit (deadline Fri 2026-12-04 2:00 PM PT) | T-038 |

Full list: [`.kiro/specs/ghost-narrator/tasks.md`](.kiro/specs/ghost-narrator/tasks.md).

## Kiroween 2026

Entry for [Kiroween 2026](https://kiroween.devpost.com). Category: Decision pending (D-013), due 2026-11-20 (ADR 0011, owner confirmation needed). The Kiro artifacts are in [`.kiro/`](.kiro/):

- Specs: `ghost-narrator`, `projectionist-core`, `booth-studio`, `usher-cli`, `projectionist-mcp`
- Steering, hooks, six custom agents, a Crew workflow and MCP settings

How Kiro is used, with status per item: [`KIRO_USAGE.md`](KIRO_USAGE.md). Official rules: [`kiroween.md`](kiroween.md). Submission tracking: [`docs/SUBMISSION-CHECKLIST.md`](docs/SUBMISSION-CHECKLIST.md).

## Documentation

| Doc | Topic |
|---|---|
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Components, pipeline, interfaces |
| [`docs/GATE.md`](docs/GATE.md) | 2026-11-13 build or fall back scorecard |
| [`docs/GATE-TASKS.md`](docs/GATE-TASKS.md) | Eleven task packets for the gate, with one Kiro prompt each in [`docs/kiro-prompts/`](docs/kiro-prompts/) |
| [`IMPLEMENT.md`](IMPLEMENT.md) | Paste-into-Kiro prompt for the gate work, in dependency order |
| [`docs/COST.md`](docs/COST.md) | Spend plan, Verified and Assumption |
| [`docs/RUNBOOK.md`](docs/RUNBOOK.md) | Deploy, monitor, roll back, tear down (plan only) |
| [`docs/SECURITY-MODEL.md`](docs/SECURITY-MODEL.md) | Trust boundaries and threats |
| [`docs/ACCESSIBILITY.md`](docs/ACCESSIBILITY.md) | Commitments and test plan |
| [`docs/TESTING.md`](docs/TESTING.md) | Commands, layers, ten properties |
| [`docs/DEMO-SCRIPT.md`](docs/DEMO-SCRIPT.md) | Video storyboard |
| [`docs/AUDIT.md`](docs/AUDIT.md) | Audit method, severity scale, findings and fix commits |
| [`docs/KNOWN-LIMITATIONS.md`](docs/KNOWN-LIMITATIONS.md) | What is not built, not verified or pending |
| [`docs/adr/`](docs/adr/README.md) | Decision records |
| [`docs/strategy/`](docs/strategy/README.md) | Research behind the project choice |

## Honesty rules

Planned work is labeled Planned with an owner task id. Prices and statistics are labeled Verified or Assumption. Evidence in `evidence/` comes only from runs that happened.

## Security and conduct

[`SECURITY.md`](SECURITY.md), [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md), [`CHANGELOG.md`](CHANGELOG.md).

## License

MIT. See [`LICENSE`](LICENSE).

## Diagrams

The diagrams are generated from `docs/diagrams/generate.py`. Each image links to its SVG for full resolution.

### System overview

[![Ghost Narrator system overview](docs/diagrams/svg/01-system-overview.svg)](docs/diagrams/svg/01-system-overview.svg)

[SVG](docs/diagrams/svg/01-system-overview.svg)

What the boxes are:

- Describer: reviews cues in the Booth. Every decision is a human decision.
- Booth studio: Next.js on Vercel. Its API routes read and write the single DynamoDB table and sign links to the media bucket. It never renders audio.
- Media bucket: private S3 bucket for the source clip, keyframes, title card frames, rendered cue audio, description cache and exports.
- App table: one DynamoDB table holding projects, cues, decisions (append only), analysis runs and stage records.
- Worker Lambda: container image with ffmpeg. It runs the eight analysis stages and the mix, shorten and measure events.
- Bedrock and Polly: the vision model for drafts, critic and OCR, and Neural voices for cue audio.
- Local tools: the Usher CLI lints HTML for missing description tracks. The Projectionist MCP server runs frame and speech tools for a local agent.

Solid lines are request and data paths. Dashed grey lines are background or optional work.

### CI pipeline

[![CI pipeline on every push and pull request](docs/diagrams/svg/10-ci-pipeline.svg)](docs/diagrams/svg/10-ci-pipeline.svg)

[SVG](docs/diagrams/svg/10-ci-pipeline.svg)

The verify job runs in file order from .github/workflows/ci.yml. The first group runs the checks that read files: style, the .kiro guard, spec integrity, links, UI contrast, tokens and the dependency audit for high and critical advisories. The second group runs formatting, lint, typecheck, the projectionist build, the tests and the Booth build. A failure in either group stops the job.

