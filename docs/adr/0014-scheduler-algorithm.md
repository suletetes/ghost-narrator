# ADR 0014: Scheduler algorithm, owner choice 1 (exact DP)

- **Status:** Accepted, owner choice 1 (exact DP). REQ-SCH-011 was amended on 2026-11-21 to the count property (audit fix), so P4 now passes as a normal test. The per-cue set monotonicity of the original wording is not claimed; see the accepted deviation below.
- **Date:** 2026-11-13
- **Owner:** suletetes
- **Related:** decision D-009, D-005, GAP-018, PC-T05, property P4 (REQ-SCH-011), `evidence/pbt/2026-11-12-p4-greedy-counterexample.md`, `evidence/pbt/2026-11-13-algorithm2-timing-and-p4.md`

## Context

The scheduler places each approved cue in a gap, earliest fit, in shot order. Property P4 says that enlarging a gap never turns a placed cue into an unplaced one. Greedy earliest fit breaks P4. The counterexample is recorded in `evidence/pbt/2026-11-12-p4-greedy-counterexample.md`: a 5312 ms cue that was unplaced fits after a speech span is removed, uses time that a later cue needed, and pushes that later cue out by 1 ms.

Two ways forward were offered to the owner:

- **Option 1.** Build algorithm 2, the order-preserving exact dynamic program over every integer start (`.kiro/specs/projectionist-core/design.md` section 4, item 6). Keep REQ-SCH-011 as written.
- **Option 2.** Restate REQ-SCH-011 as a count property under a new REQ id: the number of placed cues never falls when a gap grows. This was the earlier recommendation, labeled A.

## Decision

Owner choice: **option 1**. The owner's answer in chat is recorded as: "Choose option 1: exact DP over every integer start." The owner also kept the spec as written.

Consequences for the build:

1. The scheduler is built on algorithm 2 (PC-T05, FEAT-001 step 13). Greedy earliest fit is replaced.
2. On 2026-11-18 P4 was kept as `it.fails` in `core/test/properties.test.ts` and the unmet per-cue requirement was accepted. On 2026-11-21 the owner directed the audit fix: REQ-SCH-011 is amended to the count property, P4 becomes a normal passing `it`, and the speech-span-removal set change is recorded in a hand-written regression case. The earlier timing and P4 run is in `evidence/pbt/2026-11-13-algorithm2-timing-and-p4.md`.

## Spec amendment

The 2026-11-18 owner decision was to keep REQ-SCH-011 as written and accept the deviation. The 2026-11-21 audit fix supersedes that part of the decision: option 2 (the count property) is now the requirement. `.kiro/specs/ghost-narrator/requirements.md` REQ-SCH-011, both design property tables, D-009 and Assumption A-01 were amended accordingly. The count is monotonic when a gap grows; the placed set is not, and the hand-written case in `core/test/properties.test.ts` demonstrates it.

## Consequences

- Greedy placement is no longer the scheduler's rule. The placed set may differ from the greedy result on the same input.
- The P1, P2, P3, P5, P6, P8 and P9 properties must keep passing on algorithm 2.
- Nothing here is a claim that algorithm 2 satisfies per-cue P4. The design does not prove it, and this decision does not rely on it.
