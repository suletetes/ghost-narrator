# ADR 0010: Gate date and scope

- **Status:** Accepted on 2026-11-18. The final gate decision after the live run goes in a later ADR.
- **Date:** 2026-11-12
- **Owner:** suletetes
- **Related:** GAP-001, R01 in `docs/audit-2026/05-remediation-plan.md`, `docs/GATE.md`, PC-T14. The gate packet index `docs/GATE-TASKS.md` was removed in `b7200ef`.

## Context

The gate in `docs/GATE.md` was set for 2026-11-13. As of 2026-11-12 no Result cell was filled, `evidence/gate/` did not exist, and no packet in the now-removed `docs/GATE-TASKS.md` had run. The prerequisite chain had a loop: T-017 needed tasks that T-020 owns after the gate. PC-T14 now breaks that loop (the gate slice depends only on PC-T01).

This record is written before any result is known. It fills no Result cell and changes no threshold.

## Decision

1. The gate runs as written on 2026-11-13. Thresholds for G1 to G7 do not change, and decision rule 4 (a borderline result is a fail) stays.
2. G4 is narrowed in the way `docs/GATE.md` already allows: a minimal scheduler and codec (PC-T14) are enough.
3. What can be measured on that date depends on packets the owner has to run first. The packet that each item needs is listed below. An item whose packet has not produced saved evidence by the end of 2026-11-13 is recorded as Not run, and a Not run item is not a pass.

| Item | Packets that must have saved evidence | Can be measured on 2026-11-13 |
|---|---|---|
| G1 | T-GATE-01, T-GATE-02, T-GATE-03, T-GATE-04, T-GATE-06, T-GATE-07 | Only if all six ran. Not known today |
| G2 | T-GATE-01, T-GATE-02, T-GATE-03, T-GATE-04 | Only if the four ran and a person rated 20 cues. Not known today |
| G3 | T-GATE-01, T-GATE-02, T-GATE-03, T-GATE-05 | Only if the four ran. Not known today |
| G4 | T-GATE-06 (PC-T14) | Only if the slice is written and run at 10,000 runs. Not known today |
| G5 | T-GATE-01 | Only if the maintainer's AWS access works. Not known today |
| G6 | T-GATE-08 after G1 | Not a decision item |
| G7 | T-GATE-09 | Sending messages is within the owner's control |

4. If the owner prefers to move the gate date instead, the move is written here before any result is known, to one stated date, with thresholds unchanged. This record then gets a Superseded link. No such move is made by this record.

## Consequences

- If any of G1 to G5 is Not run or fails on 2026-11-13, rule 2 applies and the fallback in `docs/strategy/the-ferryman.md` is chosen, unless the owner moved the date first.
- Nothing in this repository claims a gate result. The Result summary in `docs/GATE.md` stays blank.
- The decision that T-GATE-10 records after the gate takes the next free ADR number. Numbers 0001 to 0015 are taken, so the number is 0016 or later.

## Owner confirmation needed

Whether to run on 2026-11-13 as written or to move the date once, in writing, before any result is known.
