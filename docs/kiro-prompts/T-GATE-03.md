# T-GATE-03: ffmpeg spike: shots, merge, title-card spans, keyframes

Paste this whole file into Kiro. It is self-contained. Work on this packet only.

- **Task id:** T-GATE-03
- **Maps to:** T-014 (part), PC-T10 (spike form) in `.kiro/specs/ghost-narrator/tasks.md`
- **Gate item:** G1 (part)
- **Depends on:** T-GATE-02
- **Time box:** 3 hours
- **REQ:** REQ-SHT-001, REQ-SHT-002, REQ-SHT-004, REQ-TIT-001, REQ-ING-002
- **Owner:** suletetes
- **Status:** Not started. Traceability rows stay Not started until code and a passing test land together.

## Read first

Before any edit, read:

- `AGENTS.md` if present, then every file in `.kiro/steering/` (`product.md`, `honesty.md`, `writing-style.md`, `testing.md`, `security.md`, `aws.md`, `git-workflow.md`, `accessibility.md`, `timing.md`).
- `.kiro/specs/ghost-narrator/requirements.md`, `design.md`, `tasks.md` and `traceability.md`, and the focused spec named in the task's files list.
- `docs/GATE.md` (thresholds G1 to G7 and the decision rule), `docs/COST.md`, `docs/RUNBOOK.md`, `evidence/README.md`, `evidence/HOW-TO-RECORD.md`, `KIRO_USAGE.md`.
- `docs/GATE-TASKS.md` for the index, the dependency order and the conventions shared by all packets.

## Goal

On the gate clip, measure shot detection at four thresholds, apply a 1 second merge, find black-span title cards, and extract one keyframe per merged shot. The result feeds T-GATE-04, T-GATE-05 and T-GATE-07, and it checks the earlier research numbers against this clip.

## Gate item

G1 (part). Thresholds are fixed in `docs/GATE.md` and are not changed after results are seen.

## Prerequisites

- T-GATE-02 done (a clip of 60 to 90 s exists) or its fallback clip.
- ffmpeg and ffprobe installed.

## Files to create or edit

- `scripts/gate/scenes.mjs` (create): runs ffmpeg, parses stderr, prints JSON. Plain Node, no new dependencies, spawns ffmpeg with an argument array (never a shell string).
- `scripts/gate/merge.mjs` and `scripts/gate/merge.test.ts` (create): pure merge function and its test, written first.
- `evidence/gate/g1/scenes-sweep.json` and `evidence/gate/g1/scenes-sweep.md`.
- `evidence/gate/g1/black-spans.json`, `evidence/gate/g1/keyframes/` (jpg files and a manifest).

## Steps

1. Read `docs/ARCHITECTURE.md` (measured numbers) and `.kiro/steering/honesty.md` rule 8. These numbers were measured on one 120 s clip: threshold 0.08 gave 163 cuts, 0.15 gave 28, 0.25 gave 17, 0.35 gave 12; near-duplicate cuts cluster within 0.3 s. They are not claims about every video, and this task measures again on the gate clip.
2. Write the test for the merge function first and watch it fail. Cases: cuts 16.08 and 16.28 merge into one; 32.63 and 32.67 merge; a cut exactly 1.0 s after the previous kept cut is kept; empty input; unsorted input is sorted or rejected (state which). The rule: a cut closer than 1 second to the previously kept cut is dropped.
3. Implement `merge.mjs` to make the test pass. Run `npm test -- scripts/gate/merge.test.ts`.
4. Sweep: for thresholds 0.08, 0.15, 0.25 and 0.35 run the scene filter, for example `ffmpeg -hide_banner -i <clip> -vf "select='gt(scene,T)',showinfo" -an -f null -`, and parse `pts_time` from the showinfo lines. Save raw counts, the cut times, and the counts after the 1 second merge.
5. Black spans: run `blackdetect` (for example `-vf blackdetect=d=1.0:pix_th=0.10 -an -f null -`) and record every span start, end and duration, with the settings used. Title cards in this print are black spans with text; list how many spans the clip has (it may have none, and that is a result).
6. Pick the default threshold from the sweep and the merged counts by eye against the clip, and write the reasoning in `scenes-sweep.md` with the counts that drove it. Do not call a count correct unless a person counted the shots by eye; if a person counted, record that count and who counted.
7. Keyframes: for each merged shot extract one frame near the shot midpoint, scaled to 1280 pixels wide, as jpg. Write a manifest with shot index, start, end, frame file and SHA-256.
8. Record wall-clock seconds for each ffmpeg stage (probe, scenes, black, keyframes) in the sweep file. T-GATE-07 uses these.
9. Compare with the research numbers in a short table: research clip count, gate clip count, clip length for each. Say plainly that the two clips differ in length and content, so the counts are not expected to match.

## Acceptance criteria

- `merge.test.ts` has at least 5 cases, fails before the implementation and passes after.
- `scenes-sweep.json` has raw and merged cut counts for all four thresholds 0.08, 0.15, 0.25, 0.35 on the gate clip, with the ffmpeg version string.
- `black-spans.json` lists every black span of 1.0 s or more with start, end and duration (an empty list is valid and stated).
- `keyframes/` has exactly one jpg per merged shot at the chosen threshold, and the manifest count equals the merged shot count.
- No cut in the merged list is within 1.0 s of the previous one.
- Stage wall-clock times are recorded in seconds.

## Verification commands

Run from the repository root:

- `npm test -- scripts/gate/merge.test.ts`
- `node scripts/gate/scenes.mjs tmp-media/clip.mp4` (prints JSON; compare counts with the saved file)
- `ls evidence/gate/g1/keyframes/*.jpg | wc -l` equals the manifest count
- `npm run lint`
- `npm run typecheck`
- `npm run style:check`

Also run before the last commit: `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run style:check`, `npm run kiro:check`, `npm run spec:check`, `npm run links:check`, `npm run ui:contrast`, `npm run tokens:check`. Report each result as it was.

## Time box

3 hours. If the time box ends before the acceptance criteria are met, stop, save what exists, and report what is missing.

## Risks and stop rule

- No threshold gives a count a person agrees with. Stop rule: after 3 hours, record the best setting and its shortfall, and carry on with human-corrected shot boundaries for the gate; say so in the log. This does not by itself fail G1.
- ffmpeg stderr format differs by version. Record the version and test the parser on a saved fixture of real output.
- Shell string building from file names. Use argument arrays only (REQ-SEC-009).

## Evidence to save

Evidence goes under `evidence/` with the paths below, and file names start with the run date (`YYYY-MM-DD`) where a run is involved. Save raw files, redacted per `evidence/README.md`.

- `evidence/gate/g1/scenes-sweep.json`, `scenes-sweep.md`, `black-spans.json`, `keyframes/manifest.json` and the jpg files.

## Commit suggestions

One concern per commit. Suggested subjects, in order:

- `test: add failing test for 1 second cut merge`
- `feat: add cut merge function for the gate spike`
- `docs: record shot threshold sweep on the gate clip`
- `docs: record black spans and keyframes for the gate clip`

Commit command (identity is passed per command, never stored in git config):

```bash
git -c user.name="suletetes" -c user.email="sulea841@gmail.com" commit -m "<message>"
# with GIT_AUTHOR_NAME, GIT_AUTHOR_EMAIL, GIT_COMMITTER_NAME and GIT_COMMITTER_EMAIL exported to the same values
```

## Rules for this task

1. Read the specs and steering files above before writing anything. If a file is missing or disagrees with this packet, say so and stop to ask; do not guess.
2. Where this packet says test first, write the test, run it, show it failing, and only then write the implementation. Do not claim a test is meaningful if it never failed.
3. Never claim a result that was not measured. Every number you write comes from a saved file, and you name the file. If a run fails, save the failure and report it. A failed run is a result.
4. Do not change a gate threshold, a requirement or a property to fit a result.
5. Never put credentials, account ids, keys, tokens, signed URLs, invite codes or personal contact details in any file, log, commit message or chat. Redact per `evidence/README.md` and replace removed values with `[redacted]`.
6. Do not create or change real AWS resources from an agent session. Write the steps; the owner runs commands that touch AWS in their own terminal.
7. Writing style: no em dash, no en dash used as a dash (write ranges with the word to), no emoji, sentence case headings. Run `npm run style:check` before every commit.
8. Commits: atomic, conventional subject under 72 characters, staged by file name (never `git add -A`), authored and committed as suletetes, no Co-authored-by trailer, no git config change, no history rewrite, no push. Workflow files stay off `main`.
9. Stay inside this packet. Do not start another packet, and do not build product features that belong to later tasks (T-020 and after).
