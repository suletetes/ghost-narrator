# ADR 0001: Keep the name Ghost Narrator

- **Status:** Accepted
- **Date:** 2026-11-11
- **Owner:** suletetes
- **Related:** D-001; REQ-PRD-006

## Context

The repository was created as `suletetes/ghost-narrator`. The research in `docs/strategy/` suggested a different name. A 2026 Kiroween entry named "Ghost Captions" is in the same theme (media accessibility with a ghost motif). It shows sounds for Deaf and hard-of-hearing viewers and is not audio description, but a judge may see two ghost-themed media accessibility entries.

## Decision

Keep "Ghost Narrator". The one-line description ("AI drafts, a human approves, a scheduler places") and the honest claim carry the distinction, not the name. A rename remains possible until the submission is made.

## Consequences

- The repository, package names and docs use the current name.
- If a rename happens, it is one commit per concern: repository name, package names, docs, UI copy.
- The README states what the product does in its first paragraph so the name does not have to.
- Decision to revisit: before the demo video is recorded (task T-034).
