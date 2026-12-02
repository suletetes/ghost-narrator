# G2 Draft Quality Summary

Date: 2026-12-02
Clip: g2-90s2.mp4 (90 s high-contrast color-shot clip), source project db48efe8ed8c316db8a1896dd208ac60
Rater: PENDING. The project owner must rate the cues in `ratings.csv`.

Total cues rated: 0 of 24 available in `ratings.csv`
Usable: pending
Needs edit: pending
Wrong: pending

Threshold:
  60% usable required, actual: pending, NOT YET EVALUATED
  15% wrong maximum, actual: pending, NOT YET EVALUATED

Result: not passed

The `ratings.csv` file was generated from a live run through the deployed worker with real Bedrock Nova Lite drafts. Every row has the cue id, start time and exact draft text. Replace the literal `rating` cell in each row with `usable`, `needs edit` or `wrong`, and add a short note where useful. A human must do this: a model rating its own output does not count.

After rating, recompute with:

  node -e "const c=require('fs').readFileSync('evidence/gate/g2/ratings.csv','utf8').trim().split('\n').slice(1).map(l=>l.split(',')); const u=c.filter(r=>r[3]==='usable').length; const w=c.filter(r=>r[3]==='wrong').length; console.log({total:c.length,usablePct:u/c.length,wrongPct:w/c.length})"

Then fill this file and set the G2 row in `docs/GATE.md`.
