---
inclusion: always
---

# Product steering: Ghost Narrator

Status: pre-alpha. Hackathon: Kiroween 2026. Read this before any change.

## One sentence

Ghost Narrator is a studio where AI drafts audio description from video frames, a human describer approves every line, and a scheduler places each approved line so it never collides with speech, other cues, or title cards read aloud.

## The claim we make

Use this wording exactly, and nothing stronger:

> No description is ever scheduled on top of speech, on top of another description, or on top of a title card being read aloud, and every approved line fits its window or becomes a labeled pause.

We say the product "supports a WCAG 1.2.5 workflow". We never say it makes a video WCAG compliant or conformant.

## Who it is for

- Describers who write audio description and want a faster first draft.
- Teams that publish video and need to meet WCAG 1.2.5 (level AA) or, optionally, 1.2.7 extended description (level AAA).
- Reviewers who need to see why each cue sits where it does.

## Non-negotiable product rules

1. The human decides. AI output is a draft until a person approves it. Rejected and draft cues never reach the schedule or any export.
2. The scheduler is deterministic code in `core/`. No model decides timing.
3. A cue that does not fit is shifted within tolerance, shortened by the critic, marked extended (video pauses), or left unplaced for a human. It is never silently overlapped.
4. Exports contain exactly the approved cues.
5. Anything not built is labeled Planned with an owner task id, or Decision pending with a task id.

## Sourced facts we may cite

- WHO: at least 2.2 billion people have a vision impairment.
- ADA Title II web rule: compliance date for state and local government entities with a total population of 50,000 or more is 2027-04-26, after an April 2026 interim final rule extension (2028-04-26 for smaller entities).
- European Accessibility Act: applies since 2025-06-28.
- WCAG 1.2.5 audio description (prerecorded) is level AA. 1.2.7 extended audio description is level AAA.
- W3C technique H96 (an advisory technique, last reviewed September 2023) notes there is no native browser support for `<track kind="descriptions">`, and that JavaScript polyfills exist.

These facts were not re-fetched from their primary sources in the 2026-11-12 audit (GAP-056). Re-check each one and record the date before it appears in README or landing copy.

No other statistics. If a number has no source, do not write it.

## Where things live

- Specs: `.kiro/specs/` (ghost-narrator, projectionist-core, booth-studio, usher-cli, projectionist-mcp).
- Code: `core/`, `apps/booth`, `apps/usher`, `worker/`, `mcp/projectionist`, `infra/`.
- Proof: `evidence/` (redacted, never invented).
