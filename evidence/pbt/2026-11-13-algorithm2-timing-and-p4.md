# Algorithm 2 (exact DP): timing and P4 result

Run at (UTC): 2026-11-13
Git SHA at the time of the run: b4c0105 (scheduler change not yet committed; see the commit that adds this file)
Run by: shell commands with vitest and fast-check, not a Kiro hook run
Decision: owner chose option 1 (exact DP over every integer start, spec kept as written). Owner answer in chat: "Choose option 1: exact DP over every integer start."

## Timing

Command: `npx vitest --run core/test/properties.test.ts core/test/webvtt.test.ts -t "P1|P2|P7" --reporter=verbose`
Raw log: `evidence/pbt/2026-11-13-algorithm2-timing.log`

| Property | Runs | Time (vitest) | Default timeout |
|---|---|---|---|
| P1 no two scheduled blocks overlap | 10000 | 2511 ms | 5000 ms |
| P2 every standard cue inside a gap with margin | 10000 | 2288 ms | 5000 ms |
| P7 WebVTT round trip | 10000 | 977 ms | 5000 ms |

Small run: the count property (1000 runs, same generator) took 561 ms. The 10000-run properties fit under the default 5000 ms timeout on this machine, so no timeout change was made. The machine is a sandbox, and a slower machine could hit the limit. The owner should re-check on the gate machine.

No seed was pinned for these timing runs.

## P4 under algorithm 2

P4 (enlarging a gap never unplaces a placed cue) fails for algorithm 2. Four fixed fast-check seeds each found a counterexample. These are the runs-to-failure figures from the search that used `numRuns: 1000`:

| Seed | Runs until a counterexample |
|---|---|
| 1 | 234 |
| 2 | 610 |
| 3 | 648 |
| 20261113 | 16 |

Design 4 item 8 predicted this: the tie-break can choose a different set after a gap grows. The test in `core/test/properties.test.ts` is kept as an expected failure with fixed seed 1, so it is reproducible.

Not proven: the count property (the number of placed cues never falls when a gap grows) passed 1000 runs. It is the proposed REQ-SCH-011 restatement under ADR 0014 option A. The owner still has to amend the spec.

## Status

- The property is not weakened.
- REQ-SCH-011 stays as written in the spec until the owner amends it.
- The 2026-11-12 greedy counterexample remains in `evidence/pbt/2026-11-12-p4-greedy-counterexample.md`.
