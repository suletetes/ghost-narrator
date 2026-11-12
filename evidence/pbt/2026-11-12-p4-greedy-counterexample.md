# Property run: P4 fails for the greedy scheduler

Run at (UTC): 2026-11-12
Git SHA: 3f267d1
Run by: a shell command (`vitest` with fast-check), not a Kiro hook run
Property: P4, enlarging a gap never turns a placed cue into an unplaced one (REQ-SCH-011)
Result: failed. The first run found it after 200 tests with seed -806785613, and the replay below fails on its first test.

## Counterexample in words

Clip 10007 ms, one speech span `[2005, 5418)`, margin 375, tolerance 690. Cue `c02` (approved, 5312 ms, anchor 3463) cannot fit anywhere, so before the change it is unplaced. Cue `c05` (approved, 300 ms, anchor 7769) is placed. Removing the speech span enlarges the gap. Now `c02` fits and is placed at 2773 (anchor minus tolerance), ends at 8085, and the cursor becomes 8085 + 375 = 8460. The latest start `c05` may use is 7769 + 690 = 8459, so `c05` becomes unplaced by 1 ms. A cue that was placed before is unplaced after the gap grew.

## Cause

Greedy earliest fit places every cue it can, so a cue that was unplaced before can start to fit and consume time that a later cue needed. This is the risk named in the umbrella design section 7.

## Replay output (unchanged, trimmed after the first assertion line)

```text
 FAIL  core/test/zz-p4.test.ts > P4 replay
Error: Property failed after 1 tests
{ seed: -806785613, path: "353:147:0:0:0:0:0:4:4:1:0:1:2:2:2:2:2:6:0:0:3:2:1:0:4:5", endOnFailure: true }
Shrunk 0 time(s)
Got AssertionError: expected false to be true // Object.is equality
```

The replay used a temporary test file that copied the P4 body and passed the seed and path to `fc.assert`. The file was deleted after the run. The counterexample line was cut here for length; the case is described above.

The full counterexample is in the output of `npm test -- core/test/properties.test.ts` when the `it.fails` marker is removed from P4.

## Status

- The property is not weakened. `core/test/properties.test.ts` keeps P4 as `it.fails`, so the suite goes red on the day the scheduler satisfies P4.
- REQ-SCH-011 is not met by the current scheduler.
- Decision D-005 stays pending. The design names a dynamic program as the fallback, and its monotonicity is itself unproven (decision D-009, GAP-018). That scheduler is not built.
- P8 (shortening a cue) passed 1000 runs on the same code. This is one run, not a proof.
