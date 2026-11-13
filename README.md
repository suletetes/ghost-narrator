# Ghost Narrator

![Status: pre-alpha](https://img.shields.io/badge/status-pre--alpha-orange) ![License: MIT](https://img.shields.io/badge/license-MIT-blue) ![Node 22](https://img.shields.io/badge/node-22-green)

A studio where AI drafts audio description from video frames, a human describer approves every line, and a scheduler places each approved line so it never collides with speech, other cues, or title cards read aloud.

> **Status: pre-alpha.** This repository holds specifications, steering, scaffolding and domain types. The scheduler, pipeline and studio UI are not built yet. Every unbuilt item is labeled Planned with an owner task id. The work for the 2026-11-13 gate is written as task packets in [`docs/GATE-TASKS.md`](docs/GATE-TASKS.md) (Planned, none run).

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
| `core/` | Types, scheduler, WebVTT codec, cue lifecycle | Built except the export builder; P4 fails for the greedy scheduler (T-020 partly done) |
| `apps/booth/` | Next.js studio | App shell and a Studio review over a labelled fixture bundle. No upload, no live pipeline. Rest Planned (T-022) |
| `apps/usher/` | CLI, Kiro hook and Kiro Power for videos without description tracks | Placeholder. Planned (T-023) |
| `worker/` | Lambda container running ffmpeg | Placeholder. Planned (T-021) |
| `mcp/projectionist/` | Local MCP server | Placeholder. Planned (T-024) |
| `infra/` | AWS CDK | Placeholder. Planned (T-025) |
| `published/` | Public-domain or CC0 described films | Empty. Print rights are an open owner decision. Planned (T-026) |
| `evidence/` | Redacted logs, test seeds, Crew outputs | Script runs and one property run exist. No Kiro hook, agent or Crew run is recorded. Planned (T-037) |
| `docs/` | Architecture, cost, runbook, ADRs, gate | See below |
| `.kiro/` | Specs, steering, hooks, agents, Crew, MCP settings | Present |
| `ghost-narrator-ui/` | UI specification, design tokens, audit prompt, [Stitch prompt pack](ghost-narrator-ui/STITCH_PROMPT.md) | Present. The app that uses it is Planned (T-022) |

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

There is no app to run yet. See [`CONTRIBUTING.md`](CONTRIBUTING.md).

## Stack

| Layer | Choice |
|---|---|
| Language | TypeScript strict, Node 22, npm workspaces |
| Web | Next.js 16 App Router, React 19, plain CSS with `--gn-*` tokens (ADR 0013, Proposed), on Vercel |
| Models | Amazon Bedrock vision (model id from `BEDROCK_MODEL_ID`), Amazon Polly Neural |
| Storage and data | S3, DynamoDB on-demand |
| Worker | Lambda container image with ffmpeg |
| Infra | AWS CDK TypeScript. IAM roles with OIDC, no access keys |
| Tests | Vitest, fast-check, Testing Library, axe, Playwright (the last three are Planned) |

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
