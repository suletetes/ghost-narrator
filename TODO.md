# TODO

This file lists what is still open for Ghost Narrator, and who needs to act on each item. Update it when an item closes.

Current state: the build continues under a written waiver for this run (see `docs/GATE.md`, section "Waiver for this run"). The gate's final decision is still due on 2026-11-13.

## Owner

- **Gate results in `docs/GATE.md`.** Nothing is measured yet for these:
  - G1: a 60 to 90 second clip goes from video file to WebVTT in under 5 minutes.
  - G2: at least 20 cues rated by a person. At least 60% usable as written, at most 15% wrong or misleading.
  - G3: at least 90% of words exact on at least 8 title cards.
  - G7: messages sent to at least 3 blind or low-vision contacts.
  - G6 (cost per video minute) comes from the G1 run.
- **Final build decision on 2026-11-13.** Record it in the Decision row of `docs/GATE.md`, with date and evidence.
- **Gate decision for manual items T-013 to T-016 and T-018.** Record it in `docs/GATE.md`, or give a written waiver. Evidence paths are listed in the FEAT-001 findings.
- **G4 seed.** The G4 property run was not seeded, so no fast-check seed is recorded. Re-run with a recorded seed, or accept the existing log.

## Code and spec work (FEAT-001)

FEAT-001 is paused. Steps 1 and 3 are done. These steps are still open:

- Step 2: run the style, spec, links, contrast and tokens checks. No file change is expected.
- Steps 5 to 8: add the new error codes and actor-label checks, fix the gap kinds, add the shot and title-card code, and update the lifecycle rules.
- Step 9: add the lifecycle and measurement hash changes and their tests.
- Steps 10 and 11: WebVTT serialize changes, the validate hook text, and the property test generators.
- Step 12: write the scheduler decision into `docs/adr/0014-scheduler-algorithm.md`. The owner chose option A (restate REQ-SCH-011 as a count property under a new REQ id, then build algorithm 2).
- Steps 13 to 17: build the scheduler algorithm and title-card rule, add the pause placement, export builder, and `test:props` at 10000 runs, then run the umbrella check.
- Step 4 owner gate, see above.

Other open items:

- `ghost-narrator-ui/STITCH_PROMPT.md` still mentions the command palette or the Shift+A dialog outside the keyboard table, at lines 302, 337, 355 and 461. Align them with `ghost-narrator-ui/ui.md` section 16.
- FEAT-002 to FEAT-005 are pending. They depend on FEAT-001.
