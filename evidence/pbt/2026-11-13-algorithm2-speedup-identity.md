# Algorithm 2 speed-up: output identical to the previous code

- Run at (UTC): 2026-11-13, about 20:12 (sandbox clock)
- Git SHA before the change: f3d31ec. The change is in `core/src/scheduler.ts` only (function `placeExact` and three helpers).
- Reason: the 200-cue reschedule was too slow for REQ-STU-003 (see `evidence/booth/2026-11-13-bs-t09-schedule-timing.md`). This record covers the speed-up and its check.
- Authority: orchestrator choice 1a under owner delegation (not an owner confirmation). The spec was not changed.

## What changed

The old code rebuilt the whole Pareto frontier for each cue by sorting the full frontier together with the new candidates. A spread input kept up to about 327,000 frontier entries, so each run made about 33 million comparisons.

The new code does two things, and neither changes the order of entries:

1. The new candidates for one cue are sorted on their own, then merged into the frontier with a linear merge, using the same comparison as before.
2. Frontier entries that end before the first new candidate are not touched. Only the tail from that point is merged and filtered again.

Both steps are exact. The argument is that the frontier is already in the order the old sort produced, so the old sort only moved the tail.

## Identity check

Every fixture was run through the scheduler from the old source (`git show f3d31ec:core/src/scheduler.ts`) and from the new source. Each result, including the placed starts, unplaced cues, reasons and pauses, was written as JSON, one line per fixture.

- Fixtures: 627 in total.
  - `spread-200`: the 200-cue spread fixture from the timing run.
  - `dense-200`: the 200-cue dense fixture from the timing run.
  - `random-small-1` to `random-small-600`: seeded random inputs with up to 60 cues, random clip length, speech spans, title-card read-aloud blocks, the four cue statuses, and random scheduler config.
  - `random-200-1` to `random-200-25`: seeded random inputs with up to 200 cues.
- Result: the two output files are byte-identical.
  - sha256 before: `993330da2f7ae5696306b49afd42adab9242e2150166e2daa592f1a100536aaa`
  - sha256 after: `993330da2f7ae5696306b49afd42adab9242e2150166e2daa592f1a100536aaa`
  - Both 664,795 bytes.
- Coverage of the fixtures, from the old output: 627 of 627 results are `ok`. 611 have at least one placed cue (5,699 placed in total). 463 have pauses. 592 have at least one unplaced cue. Reasons seen: `order-conflict` 4,296, `outside-tolerance` 3,221, `pause-max` 819, `pause-budget` 226, `no-gap` 17. No fixture hits an error path, so error text is not part of this check.

The fixture generator and the dump scripts are not committed. They were one-off files outside the repository. The check is the byte comparison above.

## Timing (median of 5 runs after 1 warm-up, same machine as the timing run)

| Fixture | Before | After |
|---|---|---|
| spread-200 | median 2252.9 ms (min 2190.1, max 2379.7) | median 92.6 ms (min 79.3, max 108.6) |
| dense-200 | median 1280.2 ms (min 1257.7, max 1296.0) | median 173.3 ms (min 168.9, max 187.7) |

These are core `schedule()` calls only. The server route and the repository are not part of these numbers.

## Property tests

`npx vitest --run core/test/properties.test.ts core/test/webvtt.test.ts core/test/scheduler.test.ts -t "P1|P2|P7" --reporter=verbose`

- P1 no two scheduled blocks overlap: passed.
- P2 every standard cue lies fully inside a gap with the margin on both sides: passed.
- P7 WebVTT round trip: passed (`core/test/properties.test.ts`).
- Result: 6 passed, 46 skipped by the filter. The exit code is 0.

P4 was not run for this record. Its test in `core/test/properties.test.ts` is unchanged, and it stays an expected failure under ADR 0014.
