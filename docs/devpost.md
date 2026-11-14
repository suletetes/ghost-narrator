# Devpost submission text (draft)

**Status: draft.** Only sourced facts appear here. Each fact cites a file in this repository or the official rules. The submission is the owner's (T-038). Nothing has been submitted.

## Decisions for the owner

| Item | Status | Owner |
|---|---|---|
| Category (Resurrection, Frankenstein, Skeleton Crew or Costume Contest) | Decision pending, D-013, due 2026-11-20 | Owner |
| Bonus prizes to enter | Owner choice. Only the bonus prizes the project qualifies for apply | Owner |
| Public repository and its license visibility | Not done. Making the repository public is the owner's action (T-036) | Owner |
| Public video, under 3 minutes | Not done. Recording and upload are the owner's (T-034) | Owner |
| Deployed URL that works logged out | Not done. No deploy has been approved (T-033) | Maintainer |
| Test credentials for judges, if any | Not applicable until a deployed URL exists | Owner |
| Submission form | Not done (T-038) | Owner |

## Project name and one line

Ghost Narrator: a studio where AI drafts audio description from video frames, a describer approves every line, and a scheduler places each approved line so it does not collide with speech, other descriptions, or title cards read aloud. Source: [README.md](../README.md).

## The honest claim (verbatim)

> No description is ever scheduled on top of speech, on top of another description, or on top of a title card being read aloud, and every approved line fits its window or becomes a labeled pause.

Source: [README.md](../README.md), "The claim". The project supports a WCAG 1.2.5 workflow. It does not claim that any video or page conforms to WCAG. Source: [README.md](../README.md).

## What exists today

Each item below has a file or a run record in the repository.

- Scheduler and WebVTT codec in `core/`, with property tests in `core/test/properties.test.ts`. Property P4 is an expected failure with a fixed seed (ADR 0014, `docs/adr/0014-scheduler-algorithm.md`).
- Booth studio in `apps/booth/`: project list, upload flow, cue review, timeline, voice settings and export. Browser checks: 20 Playwright tests, 20 passed, 0 failed, run on 2026-11-14 against a mocked API (`evidence/a11y/README.md`).
- Projectionist MCP server in `mcp/projectionist/` with four tools, tested over stdio.
- AWS CDK stacks in `infra/`. `cdk synth` works with no AWS credentials. Nothing is deployed (`infra/README.md`).
- A Bedrock vision call succeeded once, recorded in `evidence/gate/g5/`.

## What does not exist yet

- No real clip has run through the full pipeline. ffmpeg is not installed in the build environment (`KIRO_USAGE.md`, MCP section).
- No demo bundle from a real run. The demo page shows a labelled sample (`docs/DEMO-SCRIPT.md`).
- No deployed URL.
- Keyboard pass and screen reader pass are not done (`evidence/a11y/README.md`).
- Cost per video minute is not measured (`docs/COST.md`, gate G6).

## How Kiro was used

See [KIRO_USAGE.md](../KIRO_USAGE.md). It lists the specs, steering, hooks, custom agents, MCP server, property tests and the Usher Kiro Power, with the file or commit for each. It also lists what is Planned.

## Links

- Source repository: the owner publishes it. Until then the link is not public.
- Official rules and deadline: [kiroween.md](../kiroween.md). The submission deadline is Friday, December 4, 2026 at 2:00 PM Pacific Time.
- Demo script: [docs/DEMO-SCRIPT.md](DEMO-SCRIPT.md).
- Deploy instructions: [docs/deploy.md](deploy.md). No deploy has happened.
