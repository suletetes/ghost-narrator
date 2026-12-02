# Gates: detailed completion guide

Step-by-step instructions to close every open gate in `docs/GATE.md`. Each gate lists what passes, exact steps, what to save, and the common mistake that fails it. Work through them in this order. Deadline: 2026-12-04 14:00 PT.

Ground rules from the scorecard: thresholds do not change after results are seen. A borderline result is a fail. A gate is not passed until a file in `evidence/gate/` produces the number. No metric is written unless a saved file supports it.

---

## G1: end-to-end pipeline on a short clip

**Threshold:** a 60 to 90 s clip goes from video file to WebVTT in under 5 minutes of wall-clock time. The stopwatch starts at the analyze call and ends when WebVTT is written.

**Current state:** an 80 s synthetic clip completed all eight stages in 77.8 s (`evidence/gate/g1/report.md`), but no human-approved WebVTT was exported, so G1 is not passed.

### Steps

1. Choose a real 60 to 90 s clip with dialogue gaps. Note its name, source and licence. A synthetic colour-card clip is acceptable for timing but weak as evidence.
2. Open the live app, `https://ghost-narrator.vercel.app/app`, click **Enter invite code** in the header and use the code from the private Devpost field.
3. Create a project: title, optional cast names, select the clip. Wait for `Upload finished`.
4. Open the project. Click **Start analysis**. Record the UTC time of that click.
5. Wait for all eight stages to reach `done` (probe, shots, title cards, speech map, drafts, critic, measure, schedule). Do not cancel.
6. In the Studio, review each draft. **Approve** accurate ones. **Edit text** to fix a near miss. **Reject** wrong ones. Any approved cue showing **Unplaced** blocks export; fix it or reject it.
7. Open the **Export** tab. Click **Export WebVTT and sidecar**. Download the `.vtt` and `.json`. Record the UTC time the export completed.
8. Compute `end minus start` in seconds. It must be under 300 s.
9. Save the `.vtt` under `evidence/gate/g1/`, update `evidence/gate/g1/report.md` with the clip name/hash, both timestamps, the elapsed time, and the cue count. Set the G1 Result cell in `docs/GATE.md` and mark Pass only if under 5 minutes.

### Common failure

The clock includes human review. Approve fast and keep the clip short. An 80 s clip analyzed in 77.8 s leaves about 3.7 minutes for review and export.

---

## G2: draft quality rated by a person

**Threshold:** at least 20 cues rated by a person; at least 60% usable as written; at most 15% wrong or misleading. Denominator is all rated cues.

**Current state:** `evidence/gate/g2/PROVISIONAL-CUE-REVIEW.md` is an **agent** review of synthetic title-card cues (47% usable). It does not count. A model judging its own output does not count, including `scripts/run-eval.mjs`.

### Steps

1. Use a **real clip** with varied visuals. Half the synthetic shots were title cards, which forced duplicate card descriptions and depressed the score.
2. Run analysis on it as in G1. Do not approve or edit anything yet.
3. For each of at least 20 drafted cues, look at its frame in the Player pane and rate it:
   - `usable` if it can ship as written;
   - `needs edit` if a small change makes it correct;
   - `wrong` if it is inaccurate or misleading.
4. Write `evidence/gate/g2/ratings.csv` with header `cue_id,text,rating,rater,date`. One row per cue. Record the rater's name and the date. Redact personal details per `evidence/README.md`.
5. Recompute from the file: `usable / total` and `wrong / total`. Example command:
   ```
   node -e "const c=require('fs').readFileSync('evidence/gate/g2/ratings.csv','utf8').trim().split('\n').slice(1).map(l=>l.split(',')); const u=c.filter(r=>r[2]==='usable').length; const w=c.filter(r=>r[2]==='wrong').length; console.log({total:c.length,usablePct:u/c.length,wrongPct:w/c.length})"
   ```
6. Pass requires `total >= 20`, `usablePct >= 0.60`, `wrongPct <= 0.15`. Fill the G2 row in `docs/GATE.md` with these numbers and the rater/date.

### Common failure

Rating the synthetic title-card clip. Its agent review scored 47% usable, below threshold. Use real footage.

---

## G3: title card OCR accuracy

**Threshold:** at least 90% of words exact on at least 8 title cards, by word alignment (insertion or deletion counts as an error), pooled over all cards. Both the hand transcription and the model output files must be saved.

**Current state:** 8 of 8 synthetic cards were read exactly, 100% (`evidence/gate/g3/`). The expected strings were authored into the clip, not confirmed by a person, so the gate is Partial.

### Steps

1. List the eight cards from the clip script: `OPENING`, `SHIP AT ANCHOR`, `THE QUAY`, `FOLDED LETTER`, `EMPTY HALL`, `CANDLES`, `WIND RISES`, `THE END`.
2. Watch `evidence/gate/g3/` source clip and hand-transcribe each card into `evidence/gate/g3/hand-transcription.md`. A person must do this by eye.
3. Compare against `evidence/gate/g3/analysis.json` title-card fields. Case and surrounding punctuation are ignored.
4. Count exact words over all cards. Need at least 8 cards and at least 90% exact.
5. Write `evidence/gate/g3/owner-confirmation.md`: your name, date, the eight strings, the exact-word count and percentage, and a one-line confirmation that the hand transcription matches what the clip shows.
6. Set the G3 Result cell and Pass in `docs/GATE.md`.

### Common failure

Skipping the hand transcription. The authored strings in the clip script are not a human transcription.

---

## G4: scheduler properties

**Status: already passed.** P1, P2 and P7 each passed 10,000 fast-check runs; logs are in `evidence/gate/g4/`. No action needed. Do not change thresholds or seeds.

---

## G5: vision call from the maintainer's account

**Threshold:** one successful vision call with the model id read from `BEDROCK_MODEL_ID`, in a redacted call log.

**Current state:** `evidence/gate/g5/RUN-LOG.md` records HTTP 200 with `amazon.nova-lite-v1:0` in `us-east-1`, account id redacted. The account owner must confirm it is theirs.

### Steps

1. Open `evidence/gate/g5/RUN-LOG.md` and `converse-headers.txt`. Note the date, model and request id.
2. Confirm in chat or a signed note that the Bedrock account used (ending 4226) is yours.
3. Write `evidence/gate/g5/owner-confirmation.md` with your name, date and that one-line confirmation. No account id or key.
4. Set the G5 Result cell and Pass in `docs/GATE.md`.

### Common failure

Treating the recorded HTTP 200 as a gate pass. The call succeeded; the gate needs owner confirmation of account ownership. The run log says this explicitly.

---

## G6: cost per video minute

**Threshold:** a number written down, computed from real usage on the G1 run, divided by clip minutes.

**Current state:** not measured. Infrastructure account 8207 is ~$0 on Cost Explorer for the run dates; Bedrock is account 4226, whose bill cannot be read with a Bedrock API key.

### Steps (best option, no billing access needed)

1. The worker now emits `BEDROCK_USAGE model=<id> input=<n> output=<n> total=<n>` for each Converse call in `worker/src/drafter/bedrock.ts`. **This code is not live until the worker image is rebuilt and pushed.** Run `gh workflow run deploy-worker.yml` on `main` with `FFMPEG_IMAGE` digest-pinned.
2. Run a measured clip on the deployed app (as in G1).
3. Sum token usage from CloudWatch Logs Insights on the worker log group:
   ```
   fields @timestamp, @message
   | filter @message like /BEDROCK_USAGE/
   | parse @message /BEDROCK_USAGE input=(?<in>\d+) output=(?<out>\d+)/
   | stats sum(in) as inputTokens, sum(out) as outputTokens
   ```
4. Compute the number:
   ```
   node scripts/g6-cost.mjs --input <tokens> --output <tokens> --minutes <clipMinutes>
   ```
   Add `--infra <usd>` for any account 8207 spend. Prices are the verified Nova Lite v1 rates in `docs/COST.md`.
5. Alternative: read account 4226 Cost Explorer, service Amazon Bedrock, us-east-1, the run dates. Add account 8207 infra spend. Divide by clip minutes.
6. Write `evidence/gate/g6/report.md` with every input, source and date. Fill the blank row in `docs/COST.md` and the G6 cell in `docs/GATE.md`.

### Common failure

Using Nova 2 Lite prices ($0.33 / $2.75) for a Nova Lite v1 call. The worker calls `amazon.nova-lite-v1:0`, priced at $0.06 / $0.24 per 1M tokens.

---

## G7: outreach to blind or low-vision contacts

**Threshold:** messages sent to at least 3 blind or low-vision contacts. Replies are not required by the gate date.

### Steps

1. Identify three people who are blind or have low vision and who are happy to be contacted about accessibility work. Do not use names without permission.
2. Send each a short message describing the approach: AI drafts audio description, a person approves every line, a deterministic scheduler keeps it off speech. Ask one question: does this address a real failure in your workflow?
3. Save redacted copies of the sent messages in `evidence/gate/g7/`. Record the send date and channel. Redact names, emails and phone numbers per `evidence/README.md`.
4. Log any replies as received, with permission to quote. Do not invent a reply.
5. Set the G7 cell in `docs/GATE.md`.

### Common failure

Claiming replies that did not arrive. The gate is about sending the messages, not about receiving praise.

---

## Build decision (after G1 to G5)

1. Fill the Result summary at the bottom of `docs/GATE.md`: date run, commit hash, whether G1 to G5 all passed, decision, decided by.
2. If all five pass, record **build Ghost Narrator**. If any fails, rule 2 says switch to the fallback "The Ferryman" in `docs/strategy/the-ferryman.md`.
3. G6 and G7 do not change the decision but must still be recorded.
4. Do not leave the table blank. A blank decision reads as no decision.

---

## Fastest order with 2 days left

1. **G5** (one confirmation file, 5 minutes).
2. **G3** (hand transcription + confirmation, 15 minutes).
3. **G6** (redeploy worker, one run, one script, 20 minutes).
4. **G1** (real clip, human approval, export with timings, 10 minutes).
5. **G2** (20 ratings on that real clip, 20 minutes).
6. **G7** (three messages, 15 minutes).
7. Fill the result summary and submit before 2026-12-04 14:00 PT.

The repo must be public and the demo video published before any of this counts toward a valid submission.
