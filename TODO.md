# TODO

This file lists what is still open for Ghost Narrator, and who needs to act on each item. Update it when an item closes.

Current state: the build continues under a written waiver for this run (see `docs/GATE.md`, section "Waiver for this run"). The gate's final decision is still due on 2026-11-13.

## Owner

- **Spec drift (blocks `npm run spec:check`).** `design.md` section 3 in `.kiro/specs/ghost-narrator/` no longer matches the types in `core/src/index.ts`. Seven items differ: GapKind, ReadAloud, Cue, ExtendedSidecar (missing from section 3), UnplacedReason (adds `pause-max`), DecisionAction (adds `flag`), and Decision (adds `idempotencyKey`). The agent may not edit `.kiro/specs/`. Align section 3 with the code, or ask for the code to change back.
- **Spec amendment for option A (ADR 0014).** Add the new REQ id for the count property and restate REQ-SCH-011. Update P4 in both design files to match. Until then, REQ-SCH-011 is not met as written, and P4 is an expected failure in `core/test/properties.test.ts`.
- **Wording in the P10 row.** The two design files differ by "projectionist-core design section 6" against "section 6". The N-18 test normalizes that phrase. The owner may align the wording.
- **Format check on a raw evidence file.** `npm run format:check` fails on `evidence/gate/g5/converse-response.json`. The file is a raw Bedrock response saved by the parent. Reformatting it would change raw evidence. The owner decides whether to exclude `evidence/gate/` from Prettier, or to accept the failure.
- **Gate results in `docs/GATE.md`.** Still open:
  - G1: a 60 to 90 second clip goes from video file to WebVTT in under 5 minutes.
  - G2: at least 20 cues rated by a person. At least 60% usable as written, at most 15% wrong or misleading.
  - G3: at least 90% of words exact on at least 8 title cards.
  - G7: messages sent to at least 3 blind or low-vision contacts.
  - G6 (cost per video minute) comes from the G1 run.
  - G4 has a Result and no Pass value. The run was not seeded in the gate log, and the 2026-11-13 `test:props` log has seed 20261113.
- **Final build decision on 2026-11-13.** Record it in the Decision row of `docs/GATE.md`, with date and evidence.
- **Gate decision for manual items T-013 to T-016 and T-018.** Record it in `docs/GATE.md`, or give a written waiver. Evidence paths are listed in the FEAT-001 findings.

## Code and spec work (FEAT-001)

Done: Steps 0 to 17 of FEAT-001 are implemented and committed. FEAT-001 is not marked completed, because `spec:check` fails (see the spec drift item).

Remaining work is owner-side:

- The spec drift and the option A amendment above.
- The format check on the raw evidence file above.
- The gate items above.

Other open items:

- `ghost-narrator-ui/STITCH_PROMPT.md` still mentions the command palette or the Shift+A dialog outside the keyboard table, at lines 302, 337, 355 and 461. Align them with `ghost-narrator-ui/ui.md` section 16.
- The exact dynamic program (algorithm 2) is slower than the greedy scheduler was. P1, P2 and P7 at 10000 runs take about 2.5 s each, under the 5 s default timeout. Re-check on the gate machine (`evidence/pbt/2026-11-13-algorithm2-timing-and-p4.md`).
- `apps/booth` still exports approved cues without pauses (`exportApprovedVtt`). The export builder in `core/src/export.ts` is ready for it. Wiring it in is Booth work (BS-T tasks).
- FEAT-002 to FEAT-005 are pending. They depend on FEAT-001 being completed.
