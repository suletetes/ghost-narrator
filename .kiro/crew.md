# Kiro Crew: Ghost Narrator

**Goal:** Take a video clip to a human-approved, collision-free audio description track, with a written reason for every placement.

**Human role:** The describer owns every approval. Agents advise. No agent approves a cue, applies a change or publishes an export.

## Agent roster

| Agent | Role | Authority |
| --- | --- | --- |
| [Describer Critic](agents/describer-critic.md) | Description quality | Reviews drafts, suggests shorter text. Read-only. |
| [Continuity Keeper](agents/continuity-keeper.md) | Names and terms | Flags inconsistent names. Read-only. |
| [Timing Auditor](agents/timing-auditor.md) | Schedule invariants | Checks schedule against the ten properties. Read-only. |
| [Accessibility Reviewer](agents/accessibility-reviewer.md) | UI and export accessibility | Challenges the studio UI. Read-only. |
| [Security Reviewer](agents/security-reviewer.md) | Threat modeling | Reviews injection defences, secrets, upload handling. Read-only. |
| [Test Engineer](agents/test-engineer.md) | Tests and properties | Proposes tests in its report and flags removed or weakened ones. Read-only. |

## Workflow

```
Phase 1: DETECT
  Tools: ffprobe, shot detection, title-card detection, silence map (worker, MCP)
  Output: shots, gaps, read-aloud blocks
  Human checkpoint: confirm shot boundaries and title cards

Phase 2: DRAFT
  Tool: VisionDrafter (Bedrock) with frame, previous cues, cast list
  Agents: Describer Critic, Continuity Keeper
  Artifacts: evidence/describer-critic/, evidence/continuity-keeper/
  Human checkpoint: approve, edit or reject each cue

Phase 3: SCHEDULE
  Tool: core scheduler (deterministic code)
  Agent: Timing Auditor
  Artifact: evidence/timing-auditor/
  Human checkpoint: resolve unplaced cues and labeled pauses

Phase 4: REVIEW THE PRODUCT
  Agents: Accessibility Reviewer, Security Reviewer, Test Engineer
  Artifacts: evidence/accessibility-reviewer/, evidence/security-reviewer/, evidence/test-engineer/
  Human checkpoint: owner fixes or accepts each finding

Phase 5: EXPORT
  Tool: WebVTT serializer and optional audio mix
  Output: approved cues only
  Human checkpoint: owner reviews the export before publishing
```

## Rules

- Advisory agents write only under `evidence/<agent>/`.
- Every report is redacted before commit (see `evidence/README.md`).
- Agent outputs are real or absent. Nothing is hand-written to look like a run.
- Status: agents are defined. Recorded runs are Planned (owner: ghost-narrator spec, evidence task).

## Separate Crew app

A separate Kiro Crew app repository (`night-projectionist`) is planned for the Skeleton Crew category. It is documented, not created, in this repository.
