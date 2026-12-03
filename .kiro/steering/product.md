---
inclusion: always
---

# Product steering: Ghost Narrator

Status: live demo. Hackathon: Kiroween 2026. Read this before any change.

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

The facts are listed once, in section 0.2 of `.kiro/specs/ghost-narrator/requirements.md`, each with its source. Each row carries its retrieval date and a Verified label (REQ-PRD-005). All five were fetched and read on 2026-11-15, and they need a new fetch before the submission. Cite only the facts in that table.

No other statistics. If a number has no source, do not write it.

## Where things live

- Specs: `.kiro/specs/` (ghost-narrator, projectionist-core, booth-studio, usher-cli, projectionist-mcp).
- Code: `core/`, `apps/booth`, `apps/usher`, `worker/`, `mcp/projectionist`, `infra/`.
- Proof: `evidence/` (redacted, never invented).
