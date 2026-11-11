# ADR 0007: Human approval is required for every description

- **Status:** Accepted
- **Date:** 2026-11-11
- **Owner:** suletetes
- **Related:** REQ-REV-001, REQ-EXP-003, REQ-PRD-002

## Context

A vision model can describe a frame wrongly or miss what matters. Descriptions are read to people who cannot check them against the picture.

## Decision

Model output is always a draft. Only a human describer can move a cue to `approved`. The scheduler and every export accept approved cues only (properties P9 and P10). The product does not offer an auto-approve setting.

## Consequences

- Review time is part of the workflow cost. The UI is built to make review fast (keyboard-first cue list).
- Draft and rejected cues never reach an export.
- The product supports a WCAG 1.2.5 workflow. It does not claim conformance.
- Every approval is written to the audit log with the reviewer and time.
