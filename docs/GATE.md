# Gate: Friday 2026-11-13

**Status:** Not run. Result columns are blank on purpose. They are filled in only from real runs, with dates and evidence paths.
**Owner:** suletetes
**Related:** umbrella tasks T-014 to T-018 in `.kiro/specs/ghost-narrator/tasks.md`. Task packets that produce the evidence for each row: [`docs/GATE-TASKS.md`](GATE-TASKS.md) (Planned, none run).

## Purpose

Decide on 2026-11-13 whether to build Ghost Narrator or switch to the fallback. The hackathon deadline is Friday 2026-12-04 at 2:00 PM PT. Three weeks is enough to build one project well and not enough to rescue a project whose core idea fails.

## Scorecard

Thresholds are fixed now. They are not changed after results are seen.

| Id | Check | Threshold | How it is measured | Evidence path | Result | Date | Pass |
|---|---|---|---|---|---|---|---|
| G1 | End-to-end pipeline on a short clip | A 60 to 90 s clip goes from video file to WebVTT in under 5 minutes of wall-clock time | Stopwatch from the analyze call (POST analyze) to WebVTT written. Run log saved | `evidence/gate/g1/` | | | |
| G2 | Draft quality | At least 20 cues rated. At least 60% usable as written. At most 15% wrong or misleading | A person rates each cue: usable as written, needs edit, or wrong or misleading. Ratings file saved. Percentages recomputed from the file | `evidence/gate/g2/` | | | |
| G3 | Title card OCR | At least 90% of words exact, on at least 8 title cards | Compare model output to a hand transcription by word alignment (Levenshtein; an insertion or a deletion counts as an error), pooled over all cards. Both files saved | `evidence/gate/g3/` | | | |
| G4 | Scheduler properties | Properties P1, P2 and P7 each pass 10,000 fast-check runs, and every approved cue is either placed or labeled (unplaced with a reason, or a pause) | `npm test -- core/test/properties.test.ts` with `numRuns` of 10000 (the file is created by PC-T14, the gate slice that T-017 depends on, and finished by PC-T02 to PC-T05; `npm run test:props` is Planned under PC-T13). Seeds and run log saved. A check that every approved cue appears in `placed`, `unplaced` or `pauses` | `evidence/gate/g4/` | P1, P2 and P7 each passed 10,000 runs (vitest exit 0). The labeled-cue check passed at 1000 runs. No fast-check seed was recorded (run was not seeded). Log: `evidence/gate/g4/run.log`, full property file: `evidence/gate/g4/properties-full.log`. Commit e6fb660 | 2026-11-13 | |
| G5 | Vision call from the maintainer's AWS account | One successful vision model call made from the maintainer's own AWS account, with the model id read from `BEDROCK_MODEL_ID` | Redacted call log with account id removed, region and model id kept | `evidence/gate/g5/` | One Bedrock Converse call returned HTTP 200 with a description of the test image (model amazon.nova-lite-v1:0, region us-east-1, saved call 2026-11-13T13:12:23Z). Output: "The image shows a red square with a white background." Account id is redacted in the files, so the agent did not confirm the account owner. Owner confirmed the account is the maintainer's (owner answer, recorded in the run commit). | 2026-11-13 | Yes |
| G6 | Cost per video minute | A number is written down, computed from real usage on the G1 run | Usage from the AWS bill or console for the run, divided by clip minutes. Shown with its inputs | `evidence/gate/g6/` | | | |
| G7 | Outreach to blind or low-vision contacts | Messages sent to at least 3 blind or low-vision contacts asking for feedback on the approach | Redacted copies of sent messages. Replies recorded as received, with permission to quote | `evidence/gate/g7/` | | | |

Notes on measurement:

- Ratings in G2 are made by a person reading the cue and looking at the frame. A model must not rate its own output. The rater and date are recorded.
- G3 counts a word as exact when it matches the hand transcription ignoring case and surrounding punctuation. G2 uses all rated cues as its denominator. G1 starts at the analyze call and ends when the WebVTT file is written. Thresholds are unchanged.
- G4 may be run with a minimal scheduler and WebVTT codec (task PC-T14). They are finished later in task T-020 through PC-T02, PC-T04 and PC-T05.
- G6 uses prices as of the run date. Unit prices and their retrieval dates are in `docs/COST.md`. If the model id used for the run is not listed there, check the Bedrock pricing page and record the page date next to the number.
- G7 is about sending the messages. It does not require a reply by the gate date. Replies, when they arrive, are added as received.

## Decision rule

1. If G1, G2, G3, G4 and G5 all pass, build Ghost Narrator.
2. If any of G1 to G5 fails, switch to the fallback project, "The Ferryman" (an after-death digital estate executor). It is described in `docs/strategy/the-ferryman.md` (Planned, owner task T-012).
3. G6 and G7 do not block the decision. G6 must still be written down, and G7 messages must still be sent, because they feed the cost plan and the product direction.
4. A borderline result is a fail. No threshold is changed after results are seen.

## Result summary (fill in on the day)

| Item | Value |
|---|---|
| Date run | |
| Commit hash | |
| G1 to G5 all pass | |
| Decision | |
| Decided by | |

## Waiver for this run

Waiver for this run, given in writing by the owner (suletetes) on 2026-11-13. G1, G2 and G3 are not yet measured and are not passed. The build continues. The final decision stays on 2026-11-13. This waiver fills no result cell, leaves the Decision row blank, and changes no threshold.

The owner chose the recommended option for each open item on 2026-11-13. The manual items T-013, T-014, T-015, T-016 and T-018 are not done and remain with the owner. The waiver covers them only as the gate for this run. It does not record them as done. The build continues under the recommended option, and the final decision is still due 2026-11-13. If G1 to G5 do not all pass on that date, the decision rule in this file applies.

## Evidence rules

- Save raw files, not only summaries.
- Redact account ids, keys, names and contact details per `evidence/README.md`.
- If a run fails, save the failure. A failed run is a result.
- Do not write a number in a Result cell unless a saved file produces it.
