---
inclusion: always
---

# Honesty steering

Judges and users must be able to trust every statement in this repository.

## Rules

1. Never fabricate evidence: hook runs, test results, user feedback, benchmark numbers, or screenshots. If it did not happen, do not write it.
2. Label status plainly: Done, Planned (with owner task id), or Decision pending (with task id).
3. Cost numbers carry a label: Verified (with source and retrieval date) or Assumption. The single source is `docs/COST.md`.
4. No WCAG conformance claim. We say "supports a WCAG 1.2.5 workflow".
5. No invented statistics. Use only the sourced facts in section 0.2 of `.kiro/specs/ghost-narrator/requirements.md`.
6. Tests must be able to fail. No trivially passing tests, no snapshots of nothing.
7. Evidence files in `evidence/` are redacted real output. Redaction rules are in `evidence/README.md`.
8. Measured values are written with what was measured. Example: the scene filter at threshold 0.15 gave 28 cuts in a 120 second clip, at 0.08 gave 163. State the clip and the setting, not just a conclusion.
9. Bedrock per-token prices are Verified only for the models and region listed in `docs/COST.md`, with the retrieval date. For any other model, write "check the Bedrock pricing page" and do not state a figure.
10. Where the model is uncertain, the UI shows it. Confidence is a field on every cue, not a hidden detail.

## Naming risk

The project name "Ghost Narrator" is kept. A 2026 entry named "Ghost Captions" exists in the same theme. A rename stays possible. See the ADR in `docs/adr/`.
