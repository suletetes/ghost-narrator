# Build scorecard

Thresholds were fixed before any results were seen. No threshold was changed after results.

## Results

| Id | Check | Threshold | Result |
|---|---|---|---|
| G1 | End-to-end pipeline | A 60 to 90 s clip from video to WebVTT in under 5 minutes | **Pass.** 2026-12-02 live run: 65 s CC0 clip, all 8 stages done, 7 drafts, 3 approved, 1 edited, WebVTT exported in 30 s from analyze click to download (well under 300 s). Evidence: `evidence/gate/g1/run-log.md`, `evidence/gate/g1/export.vtt` |
| G2 | Draft quality | At least 20 cues rated. At least 60% usable. At most 15% wrong | **Pass.** 2026-12-02 owner rating of 24 live-drafted cues: 16 usable (66.7%), 8 needs edit, 0 wrong (0%). Evidence: `evidence/gate/g2/ratings.csv`, `summary.md` |
| G3 | Title card OCR | At least 90% of words exact on at least 8 cards | **Pass.** 8 of 8 cards exact, 34/34 words (100%); owner hand transcription and confirmation on 2026-12-02. Evidence: `evidence/gate/g3/hand-transcription.md`, `owner-confirmation.md`, `analysis.json` |
| G4 | Scheduler properties | P1, P2 and P7 each pass 10,000 fast-check runs. Every approved cue is placed, unplaced with a reason, or an extended pause | **Pass.** P1, P2, P7 each passed 10,000 runs with seed 20261113. All properties P1 to P10 pass. Evidence: `evidence/gate/g4/`, `evidence/pbt/` |
| G5 | Vision call from the maintainer's account | One successful Bedrock call with the model id from `BEDROCK_MODEL_ID` | **Pass.** 2026-11-13 Converse call, HTTP 200, `amazon.nova-lite-v1:0` in `us-east-1`; owner confirmed account 4226 is theirs on 2026-12-02. Evidence: `evidence/gate/g5/owner-confirmation.md`, `RUN-LOG.md` |
| G6 | Cost per video minute | A number written down from real usage | **Pass.** 2026-12-02 live run on the G1 clip: 11,728 input + 1,246 output tokens, $0.00100272 total, **$0.000926 per minute**. Evidence: `evidence/gate/g6/report.md`, `docs/COST.md` |
| G7 | Outreach to blind or low-vision contacts | At least 3 messages sent to blind or low-vision contacts; replies not required | **Not sent.** Ready-to-send package and evidence templates in `evidence/gate/g7/READY-TO-SEND.md`. No messages fabricated. |

## Decision

**Build Ghost Narrator.** G1, G2, G3, G4 and G5 all pass as of 2026-12-02. G6 is also recorded ($0.000926 per video minute). G7 messages remain to be sent but do not change the decision. Decided by suletetes on 2026-12-02. Commit of record: current `main` after the G5 evidence commit. Rule 1 applies: all five build gates pass, so the fallback "The Ferryman" is not used.

## Deployment, 2026-11-25

Six CDK stacks deployed in `us-east-1`. Worker image pushed to ECR (static ffmpeg 7.0.2). Booth live on Vercel with OIDC federation and the production environment variables. A live end-to-end run on 2026-11-26 created a project, uploaded a 40 s clip, completed all eight pipeline stages with zero failed shots in about 45 s, and produced WebVTT, a pause sidecar and a decoded audio mix.

A second sweep on 2026-11-26 verified three browser engines at desktop and mobile sizes, offline behavior, invite and upload limits, and validation boundaries. Evidence: `evidence/gate/BROWSER-SWEEP.md`.

## Evidence rules

Evidence files are real, redacted output. Redaction rules are in `evidence/README.md`. A failed run is saved as a result, not discarded.
