# Kiro Crew: Ghost Narrator

**Goal:** Take a video clip to a human-approved, collision-free audio description track, with a written reason for every placement.

**Human role:** The describer owns every approval. Agents advise. No agent approves a cue, applies a change or publishes an export.

## Agent roster

| Agent | Role | Authority |
| --- | --- | --- |
| [Describer Critic](agents/describer-critic.md) | Description quality | Reviews drafts, suggests shorter text. Read-only for source. Writes only under `evidence/<agent>/`. |
| [Continuity Keeper](agents/continuity-keeper.md) | Names and terms | Flags inconsistent names. Read-only for source. Writes only under `evidence/<agent>/`. |
| [Timing Auditor](agents/timing-auditor.md) | Schedule invariants | Checks schedule against the ten properties. Read-only for source. Writes only under `evidence/<agent>/`. |
| [Accessibility Reviewer](agents/accessibility-reviewer.md) | UI and export accessibility | Challenges the studio UI. Read-only for source. Writes only under `evidence/<agent>/`. |
| [Security Reviewer](agents/security-reviewer.md) | Threat modeling | Reviews injection defences, secrets, upload handling. Read-only for source. Writes only under `evidence/<agent>/`. |
| [Test Engineer](agents/test-engineer.md) | Tests and properties | Proposes tests in its report and flags removed or weakened ones. Read-only for source. Writes only under `evidence/<agent>/`. |

## Workflow

```
Phase 1: DETECT
  Tools: ffprobe, shot detection, title-card detection, silence map (worker, MCP)
  Output: shots, gaps, read-aloud blocks
  Crew step, not a product feature: the maintainer reviews shot boundaries and title cards in the evidence notes. The pipeline does not wait for this review (ghost-narrator design section 2.3 runs stages 1 to 7 in one run).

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
- Status: agents are defined. Recorded runs are Planned (owner: ghost-narrator spec, evidence task T-037).

## Separate Crew app

ADR 0011 does not plan the Skeleton Crew option. The optional entry is the Best Kiro Crew App, in a separate Kiro Crew app repository (`night-projectionist`), which is documented here and not created (task T-040, owner confirmation needed).
