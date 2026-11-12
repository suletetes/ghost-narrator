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

Defined in `.kiro/specs/projectionist-core/design.md`. They cover overlap, margin, order, monotonic gaps, idempotence, pause budgets, WebVTT round trip, shortening, draft exclusion and export equality.

## Style gate

Tests for the scripts in `scripts/` use temporary files and real git repos. They prove a bad input fails and a good one passes.

## Before finishing a task

`npm run typecheck && npm test && npm run style:check && npm run kiro:check && npm run spec:check`
