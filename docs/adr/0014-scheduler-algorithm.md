# ADR 0014: Scheduler algorithm, owner choice A

- **Status:** Accepted (owner choice, see below). The spec amendment was made on 2026-11-13: REQ-SCH-011 is superseded by REQ-SCH-022, and P4 is restated in both design files.
- **Date:** 2026-11-13
- **Owner:** suletetes
- **Related:** decision D-009, D-005, GAP-018, PC-T05, property P4 (REQ-SCH-011), `evidence/pbt/2026-11-12-p4-greedy-counterexample.md`

## Context

The scheduler places each approved cue in a gap, earliest fit, in shot order. Property P4 says that enlarging a gap never turns a placed cue into an unplaced one. Greedy earliest fit breaks P4. The counterexample is recorded in `evidence/pbt/2026-11-12-p4-greedy-counterexample.md`: a 5312 ms cue that was unplaced fits after a speech span is removed, uses time that a later cue needed, and pushes that later cue out by 1 ms.

Two ways forward were offered:

- **A (recommended).** Restate REQ-SCH-011 as a count property under a new REQ id: the number of placed cues never falls when a gap grows. Build algorithm 2, the order-preserving dynamic program in `.kiro/specs/projectionist-core/design.md` section 4, item 6.
- **B.** Keep P4 as written and build algorithm 2 with a tie-break that should keep P4 true. The design does not prove this.

## Decision

Owner choice: **A**. The owner answered in chat on 2026-11-13: "g5 yes. for 3 recommended." The "3" is item 3 of the owner question (the scheduler choice), and "recommended" selects option A.

Consequences for the build:

1. The scheduler is built on algorithm 2 (PC-T05, FEAT-001 step 13). Greedy earliest fit is replaced.
2. P4 as written in REQ-SCH-011 stays `it.fails` in `core/test/properties.test.ts` until the owner amends the spec. The test is not weakened.
3. The count property (the placed count never falls when a gap grows) is added as a test under the new REQ id once the owner adds it to the spec.

## Spec amendment (owner only)

The agent does not edit `.kiro/specs/`. The owner must:

- Add a new REQ id that states the count property, and restate REQ-SCH-011 to point to it.
- Update P4 in `.kiro/specs/ghost-narrator/design.md` section 7 and `.kiro/specs/projectionist-core/design.md` section 5 to match.

Until then, REQ-SCH-011 is not met as written.

## Consequences

- Greedy placement is no longer the scheduler's rule. The placed set may differ from the greedy result on the same input.
- The P1, P2, P3, P5, P6, P8 and P9 properties must keep passing on algorithm 2.
- Nothing here is a claim that algorithm 2 satisfies per-cue P4. The design does not prove it, and this decision does not rely on it.
