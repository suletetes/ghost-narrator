# Gate: Friday 2026-11-13

**Status:** Partly evidenced, no final decision recorded. G4 passes; G1, G3 and G5 have live evidence but need human or owner confirmation; G2 and G6 have no result yet. Result cells are filled in only from real runs, with dates and evidence paths. Thresholds are unchanged.
**Owner:** suletetes
**Related:** umbrella tasks T-014 to T-018 in `.kiro/specs/ghost-narrator/tasks.md`.

## Deployment approval, 2026-11-25

The owner approved deployment in chat and confirmed that the AWS account ending 8207 is theirs. Scope: `us-east-1`, Vercel team `suletete`, project `ghost-narrator`, model `amazon.nova-lite-v1:0`, budget email `sulea841@gmail.com`. Infrastructure stays in account 8207. Bedrock uses the working API key from account 4226, set as `AWS_BEARER_TOKEN_BEDROCK` in the Lambda environment only. The key is not in the repository or chat. Account 8207 IAM Bedrock access is not used and is not being enabled. Credentials were used in-session only. The judge invite code is generated in Vercel and is not printed or stored in the repo.

A live `bedrock-runtime converse` call with `amazon.nova-lite-v1:0` using the deploy account IAM key failed with `Access to Bedrock models is not allowed for this account`. Nova Lite is not enabled in account 8207. This path is retired. The same model works through the owner-supplied Bedrock API key from account 4226, which is the accepted production credential for Bedrock. Do not try to enable Nova Lite in account 8207.

Live gate evidence with that key:
- G1: an 80 s synthetic clip went to a written timeline in 77.8 s. Evidence: `evidence/gate/g1/`. WebVTT export still needs human approval of cues, so G1 is not marked Pass.
- G2: 23 live-drafted cues are in `evidence/gate/g3/analysis.json`. `evidence/gate/g2/PROVISIONAL-CUE-REVIEW.md` is an agent review, not a human rating. G2 is not passed.
- G3: 8 of 8 title cards were read exactly, 100 percent, in `evidence/gate/g3/`. This meets the G3 threshold on a synthetic clip.
- G6: still needs the AWS bill for the live runs.

A prompt fix was required: Nova Lite wrapped JSON in markdown fences and the strict parser rejected it. `worker/src/drafter/prompt.ts` now tells the model to start with `{` and end with `}`. `worker/src/drafter/bedrock.ts` now unwraps one optional markdown fence before strict JSON parsing and schema validation; malformed JSON and extra keys are still rejected.

The worker image was rebuilt twice. The first image used musl-linked Alpine ffmpeg binaries and failed at probe with `E_FFMPEG` in the deployed Lambda. The final image uses static ffmpeg 7.0.2 binaries in `ffmpeg-static`, digest `sha256:a2576fce0054fa993f08590a1059dc83e86395b6dc9f4c6ddd1ad3a453ddb180` as the base. The worker function was updated to digest `sha256:b9a487e310895e7514301b2ccb2b20cc8633be20fcecbc3dccf8ac62d33a148f`.

The Bedrock API key from account 4226 is set as `AWS_BEARER_TOKEN_BEDROCK` in the Lambda environment only. It is not in the repository. The deploy account remains 8207.

A live deployed end-to-end run through the Booth API on 2026-11-26 created project `6ffb1e3bb728d86c83ff9e1349c45222`, uploaded the 40 s synthetic clip, started analysis, and completed all eight stages with zero failed shots in about 45 s. The temporary invite code used for that test was replaced by a fresh random code and Vercel was redeployed.

A second sweep on 2026-11-26 checked the previously untested surfaces: three browser engines at desktop and mobile sizes, real offline behavior, invite and upload limits, validation boundaries, and two real CC0 clips through the full pipeline including WebVTT, the pause sidecar and a decoded, non-silent audio mix. No new product defects were found. Evidence: `evidence/gate/BROWSER-SWEEP.md`. These runs do not replace the human actions in G1, G2 and G3.

## Purpose

Decide on 2026-11-13 whether to build Ghost Narrator or switch to the fallback. The hackathon deadline is Friday 2026-12-04 at 2:00 PM PT. Three weeks is enough to build one project well and not enough to rescue a project whose core idea fails.

## Scorecard

Thresholds are fixed now. They are not changed after results are seen.

| Id | Check | Threshold | How it is measured | Evidence path | Result | Date | Pass |
|---|---|---|---|---|---|---|---|
| G1 | End-to-end pipeline on a short clip | A 60 to 90 s clip goes from video file to WebVTT in under 5 minutes of wall-clock time | Stopwatch from the analyze call (POST analyze) to WebVTT written. Run log saved | `evidence/gate/g1/` | An 80 s synthetic clip completed all eight stages in 77.8 s live with Nova Lite and Polly. 15 cues and a timeline were written. WebVTT export still needs human approval of cues, so the WebVTT part of G1 is not passed | 2026-11-25 | No |
| G2 | Draft quality | At least 20 cues rated. At least 60% usable as written. At most 15% wrong or misleading | A person rates each cue: usable as written, needs edit, or wrong or misleading. Ratings file saved. Percentages recomputed from the file | `evidence/gate/g2/` | 23 live-drafted cues exist in `evidence/gate/g3/analysis.json`. An agent review of 15 drafted cues is in `PROVISIONAL-CUE-REVIEW.md`; it is not a human rating and its 47 percent usable is below threshold. A person must rate at least 20 cues from a real clip | 2026-11-25 | No |
| G3 | Title card OCR | At least 90% of words exact, on at least 8 title cards | Compare model output to a hand transcription by word alignment (Levenshtein; an insertion or a deletion counts as an error), pooled over all cards. Both files saved | `evidence/gate/g3/` | 8 of 8 synthetic title cards were read exactly, 100 percent, in a live run with Nova Lite. The expected strings are authored into the clip, not transcribed by a person. Owner confirmation needed before final Pass | 2026-11-25 | Partial |
| G4 | Scheduler properties | Properties P1, P2 and P7 each pass 10,000 fast-check runs, and every approved cue is either placed or labeled (unplaced with a reason, or a pause) | `npm test -- core/test/properties.test.ts` with `numRuns` of 10000 (the file is created by PC-T14, the gate slice that T-017 depends on, and finished by PC-T02 to PC-T05; `npm run test:props` is Planned under PC-T13). Seeds and run log saved. A check that every approved cue appears in `placed`, `unplaced` or `pauses` | `evidence/gate/g4/` | P1, P2 and P7 each passed 10,000 runs (vitest exit 0). The labeled-cue check passed at 1000 runs. Seeded run (fast-check seed 20261113, exit 0, 6 passed and 8 skipped): `evidence/pbt/2026-11-13-test-props-10000-head.log`. Log: `evidence/gate/g4/run.log`, full property file: `evidence/gate/g4/properties-full.log`. Commit e6fb660 | 2026-11-13 | |
| G5 | Vision call from the maintainer's AWS account | One successful vision model call made from the maintainer's own AWS account, with the model id read from `BEDROCK_MODEL_ID` | Redacted call log with account id removed, region and model id kept | `evidence/gate/g5/` | One Bedrock Converse call returned HTTP 200 with a description of the test image (model amazon.nova-lite-v1:0, region us-east-1, saved call 2026-11-13T13:12:23Z). Output: "The image shows a red square with a white background." Account id is redacted in the files, so the agent did not confirm the account owner. Owner to confirm the account is the maintainer's before Pass is set. | 2026-11-13 | |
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

## Evidence rules

- Save raw files, not only summaries.
- Redact account ids, keys, names and contact details per `evidence/README.md`.
- If a run fails, save the failure. A failed run is a result.
- Do not write a number in a Result cell unless a saved file produces it.
