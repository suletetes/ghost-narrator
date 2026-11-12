---
inclusion: always
---

# Testing steering

## Tools

- Vitest for unit and integration tests. fast-check for property tests.
- Run from the repo root: `npm test`. Type safety: `npm run typecheck`.

## Rules

1. A test must be able to fail. Write it so that it fails before the fix and passes after.
2. No fake tests: no empty assertions, no `expect(true)`, no mocking the unit under test.
3. Property tests state the property in a comment with its REQ id and the design.md property number.
4. Keep seeds. When fast-check finds a failure, record the seed and the shrunk counterexample in `evidence/pbt/`, then fix the code, not the property.
5. Never delete or skip a failing test to get green. Fix it or report it.
6. Generators produce realistic inputs: gaps with random sizes, cues with measured durations, speech spans, read-aloud blocks.
7. Time values are integer milliseconds in generators.
8. UI tests check roles and names (Testing Library), not class names.
9. Mock AWS at the interface boundary (`VisionDrafter`, repository, Polly client), not inside it.
10. Test names describe behavior in plain words.

## The ten core properties

Definitions and fast-check plans: `.kiro/specs/ghost-narrator/design.md` section 7. Numbers P1 to P10 follow this order.

1. No two scheduled blocks overlap. (REQ-SCH-002, REQ-PRD-004)
2. Every standard cue lies fully inside a gap with at least the margin on both sides. (REQ-SCH-003, REQ-SCH-005)
3. Cue order matches shot order. (REQ-SCH-004)
4. Enlarging a gap never turns a placed cue into an unplaced one. (REQ-SCH-011)
5. Scheduling twice gives the same result. (REQ-SCH-006)
6. Total extended pause time stays under budget and each pause stays under its maximum. (REQ-SCH-008, REQ-SCH-009)
7. WebVTT serialize then parse round-trips to millisecond precision. (REQ-EXP-001, REQ-EXP-002, REQ-EXP-008)
8. Shortening a cue never makes a feasible schedule infeasible. (REQ-SCH-012)
9. Rejected or draft cues never appear in the schedule or in any export. (REQ-SCH-010, REQ-EXP-004, REQ-PRD-003)
10. Exports contain exactly the approved and extended cues. (REQ-EXP-001, REQ-EXP-003, REQ-REV-007)

## Style gate

Tests for the scripts in `scripts/` use temporary files and real git repos. They prove a bad input fails and a good one passes.

## Before finishing a task

`npm run typecheck && npm test && npm run style:check && npm run kiro:check && npm run spec:check && npm run links:check`
