# How to address the remaining gates

These four gates need different kinds of evidence. Three need your hand (a model cannot substitute), and one needs billing access.

---

## G1 - human cue approval → WebVTT

The hard part is already done: an 80 s clip analyzed in **77.8 s**. What's missing is a **person** approving cues so a WebVTT file gets written.

1. Open `https://ghost-narrator.vercel.app/app`, enter the judge invite code (kept only in Vercel Production; not stored in this repository).
2. Upload a **60–90 s clip**. Prefer real footage with natural dialogue gaps - a clip with no gaps leaves approved cues "Unplaced" and blocks export.
3. Click **Start analysis**, and note the UTC timestamp of that click.
4. In the Studio, review each draft: **Approve** the accurate ones, **Edit text** or **Reject** the rest. Any approved cue that shows "Unplaced" must be fixed first.
5. On the **Export** tab, click **Export WebVTT and sidecar** and download the `.vtt`. Note that timestamp.
6. Send me both timestamps and the `.vtt` file.

I write `evidence/gate/g1/report.md`, save the VTT, and set G1 to Pass if wall time is under 5 minutes. The clock starts at the analyze POST, so review quickly.

## G2 - 20 human cue ratings

Threshold: **≥20 cues rated by a person**, ≥60% usable as written, ≤15% wrong or misleading.

- Use a **real clip**, not the synthetic title-card clip. The provisional agent review of that clip scored 47% and is explicitly not a G2 result. The model-based `scripts/run-eval.mjs` also does not count - a model cannot rate its own output.
- For each cue, look at its frame and mark one of: `usable`, `needs edit`, `wrong or misleading`. Record rater name and date.
- Save as `evidence/gate/g2/ratings.csv` with columns `cue_id,text,rating,rater,date`.

I can generate that CSV template automatically from a fresh run's cues and add a small script that recomputes the percentages from the file. Say the word and I'll build it before you start.

## G3 - owner confirmation

We already have **8/8 exact cards** (100%) in `evidence/gate/g3/`. The only gap is that the expected strings were authored into the clip, not confirmed by a person. The eight cards are:

`OPENING` · `SHIP AT ANCHOR` · `THE QUAY` · `FOLDED LETTER` · `EMPTY HALL` · `CANDLES` · `WIND RISES` · `THE END`

Reply with a one-line confirmation that these are exactly the eight cards in `g3-clip.mp4`, and I'll write `evidence/gate/g3/owner-confirmation.md` with your name and date, then flip G3 to Pass.

## G6 - cost from the AWS bill

This one is split across two accounts:

| Account | What to pull | Where |
|---|---|---|
| **4226** | Amazon Bedrock, `us-east-1`, on 2026-11-25/26 | Billing → Cost Explorer. I only have a Bedrock API key here, so I cannot read this bill - you need to |
| **8207** | Lambda, S3, DynamoDB, Polly, data transfer, same dates | Cost Explorer. I can pull this with the in-session IAM key if you want |

Then: `(Bedrock $ + infra $) ÷ 1.333 minutes` for the 80 s G1 clip. Record the inputs in `evidence/gate/g6/report.md` and fill the blank "Cost per video minute" row in `docs/COST.md` and the G6 cell in `docs/GATE.md`.

One caveat: `docs/COST.md` lists prices for *Nova 2 Lite*, but the runs used `amazon.nova-lite-v1:0`. Bill figures avoid that mismatch; if you compute from tokens instead, get the correct unit price with a retrieval date.

---

**Fastest order:** G3 (one reply) → G6 (you pull 4226, I pull 8207) → G1 review during one live run → G2 ratings from that same clip, so you only record one clip.
