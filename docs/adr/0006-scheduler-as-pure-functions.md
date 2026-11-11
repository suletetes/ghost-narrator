# ADR 0006: Scheduler and WebVTT codec as pure functions

- **Status:** Accepted
- **Date:** 2026-11-11
- **Owner:** suletetes
- **Related:** D-005; REQ-SCH-002, REQ-SCH-003, REQ-EXP-002

## Context

The honest claim is about scheduling. It can only be tested if scheduling has no hidden state, clock, randomness or I/O.

## Decision

Implement the scheduler, the WebVTT codec and the cue lifecycle in `core/` as pure functions over plain data. Check the ten properties in `design.md` section 7 with fast-check. The algorithm choice (greedy earliest-fit or dynamic program) stays open under D-005 until P4 and P8 results are in (task PC-T05).

## Consequences

- Properties such as no overlap and idempotence can be run thousands of times in seconds.
- Measured cue durations are inputs. Measuring audio is a separate, impure step behind `CueMeasurer`.
- The properties prove the claim for the modelled inputs. They do not prove a description is good.
- A scheduler bug found by a property test is recorded in `evidence/pbt/` with its seed.
