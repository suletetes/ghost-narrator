# TODO

This file lists what is still open for Ghost Narrator, and who needs to act on each item. Update it when an item closes.

Current state: the build continues under a written waiver for this run (see `docs/GATE.md`, section "Waiver for this run"). The gate's final decision is still due on 2026-11-13.

## Owner

- **Gate results in `docs/GATE.md`.** Still open:
  - G1: a 60 to 90 second clip goes from video file to WebVTT in under 5 minutes.
  - G2: at least 20 cues rated by a person. At least 60% usable as written, at most 15% wrong or misleading.
  - G3: at least 90% of words exact on at least 8 title cards.
  - G7: messages sent to at least 3 blind or low-vision contacts.
  - G6 (cost per video minute) comes from the G1 run.
  - G4 has a Result and no Pass value. The run was not seeded.
- **Final build decision on 2026-11-13.** Record it in the Decision row of `docs/GATE.md`, with date and evidence.
- **Gate decision for manual items T-013 to T-016 and T-018.** Record it in `docs/GATE.md`, or give a written waiver. Evidence paths are listed in the FEAT-001 findings.
- **Spec drift (blocks `npm run spec:check`).** The types in `core/src/index.ts` changed for FEAT-001. The owner's spec text in `.kiro/specs/ghost-narrator/design.md` section 3 no longer matches. The types that differ are GapKind, ReadAloud, Cue, DecisionAction, Decision, and the new ExtendedSidecar. The agent may not edit `.kiro/specs/`. The owner must align section 3 with the code, or ask for the code to change back.
- **Spec amendment for option A (ADR 0014).** Add the new REQ id for the count property and restate REQ-SCH-011. Update P4 in both design files. Until then, REQ-SCH-011 is not met as written.
- **Wording in the P10 row.** The two design files differ by "projectionist-core design section 6" against "section 6". The N-18 test normalizes that phrase. The owner may align the wording.
- **G4 seed.** The G4 property run was not seeded. Re-run with a recorded seed, or accept the existing log.
- **G5 is confirmed.** No open action.

## Code and spec work (FEAT-001)

Done: Steps 0 to 12 (the owner gates were answered, and the scheduler choice is recorded in ADR 0014).

Still open, in order:

- Step 13: build the scheduler on algorithm 2 (order-preserving dynamic program, projectionist-core design section 4, item 6). Add the title-card rule (N-09). Keep P1, P2, P3, P5 and P8 passing. P4 stays `it.fails` until the spec amendment above.
- Step 14: add `core/src/pauses.ts` with `placePauses`. Add `pause-max` to `UnplacedReason`. Remove the extended branch from `schedule`. Add `core/test/pauses.test.ts`. P6 must pass.
- Step 15: add `core/src/export.ts` with `buildExport`. Replace the P10 `it.todo` with a real test. Add `core/test/export.test.ts`.
- Step 16: make the property tests read `FC_NUM_RUNS`. Add `test:props` to `package.json`. Run it at 10000 runs for P1, P2 and P7. Save the log under `evidence/pbt/`.
- Step 17: umbrella check. Run `npm test`, `npm run test:props`, `npm run typecheck` and `npm run lint`.
- Step 2 checks: `npm run style:check`, `spec:check`, `links:check`, `ui:contrast` and `tokens:check` ran and passed before the type changes. `spec:check` fails now (see spec drift above).

Other open items:

- `ghost-narrator-ui/STITCH_PROMPT.md` still mentions the command palette or the Shift+A dialog outside the keyboard table, at lines 302, 337, 355 and 461. Align them with `ghost-narrator-ui/ui.md` section 16.
- `apps/booth` still exports approved cues without pauses. The export builder (Step 15) is where extended cues get their NOTE blocks and sidecar.
- FEAT-002 to FEAT-005 are pending. They depend on FEAT-001.
