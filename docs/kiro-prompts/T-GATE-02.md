# T-GATE-02: Cut a 60 to 90 second clip with provenance and rights note

Paste this whole file into Kiro. It is self-contained. Work on this packet only.

- **Task id:** T-GATE-02
- **Maps to:** T-026 (first half), prerequisite of T-014 in `.kiro/specs/ghost-narrator/tasks.md`
- **Gate item:** G1 (input), G2, G3
- **Depends on:** none
- **Time box:** 1.5 hours
- **REQ:** REQ-ING-005, REQ-DEM-003, REQ-DEM-007
- **Owner:** suletetes
- **Status:** Not started. Traceability rows stay Not started until code and a passing test land together.

## Read first

Before any edit, read:

- `AGENTS.md` if present, then every file in `.kiro/steering/` (`product.md`, `honesty.md`, `writing-style.md`, `testing.md`, `security.md`, `aws.md`, `git-workflow.md`, `accessibility.md`, `timing.md`).
- `.kiro/specs/ghost-narrator/requirements.md`, `design.md`, `tasks.md` and `traceability.md`, and the focused spec named in the task's files list.
- `docs/GATE.md` (thresholds G1 to G7 and the decision rule), `docs/COST.md`, `docs/RUNBOOK.md`, `evidence/README.md`, `evidence/HOW-TO-RECORD.md`, `KIRO_USAGE.md`.
- `docs/GATE-TASKS.md` for the index, the dependency order and the conventions shared by all packets.

## Goal

One clip of 60 to 90 seconds taken from a public-domain print of Nosferatu (1922), with recorded provenance and a rights note, ready for the spike. If a specific print cannot be chosen with confidence, the task ends as Decision pending with options and a way to check, and no rights claim is made.

## Gate item

G1 (input), G2, G3. Thresholds are fixed in `docs/GATE.md` and are not changed after results are seen.

## Prerequisites

- ffmpeg and ffprobe installed.
- Internet access to the archive pages listed below.

## Files to create or edit

- `published/PROVENANCE.md` (create): one entry for the clip, using the fields below.
- `published/CATALOG.json` is created later by T-026. Do not create it here.
- `evidence/gate/g1/clip-info.txt` (create): `ffprobe` output for the clip and the exact cut command.
- The clip itself is not committed. Keep it under `tmp-media/`, which `.gitignore` already ignores, and commit only its SHA-256 and the metadata.

## Steps

1. Read `docs/strategy/KIROWEEN_2026_TOPIC_WIN_ANALYSIS.md` section 1.2 for the earlier research clip (120 s starting at 25:00 of a Nosferatu print). Reuse the same print if the owner still has it and can say where it came from.
2. Candidate sources to check, none of them assumed safe: Internet Archive item pages for Nosferatu, Wikimedia Commons file pages, and the Library of Congress. Open each page and read its stated license, source and any restoration credit. Write down the exact URL, the page's own rights wording and the retrieval date. If you cannot open a page, say so.
3. Do not name a print or state a rights fact from memory. Rights can differ between the film, a restoration, a re-edited cut, an added score and re-created title cards. For each candidate record: who made this version, what the page says about its rights, and whether the page links a source for that statement.
4. Pick one print only if its page gives a clear public-domain or CC0 statement for the file itself and names its source. Otherwise stop and write the entry as **Decision pending** with the options table (source URL, what the page says, what is unclear) and these checks for the owner: read the page's rights field, check whether the file is a restoration with its own terms, and ask the host (archive or Commons talk page) if unclear. Then either mark T-GATE-03 onward as blocked on this decision, or use an owner-made or CC0 test clip for the technical spikes and keep the Nosferatu choice for the published demo (T-026).
5. If a print is chosen: download it to `tmp-media/` and compute `sha256sum`.
6. Choose a 60 to 90 second window with several shots and, if possible, one black-span title card. Preview it by eye.
7. Cut it, re-encoding so the cut is frame accurate, for example `ffmpeg -ss <start> -i <print> -t <seconds> -c:v libx264 -crf 20 -an clip.mp4` (keep audio only if the print has any). Record the exact command.
8. Write the provenance entry with these fields: title, year, source URL, retrieval date, file name, SHA-256 of the source and of the clip, window start and end in the source, duration of the clip, rights statement copied word for word from the source page with its URL, who verified it and on what date, and a line that says what is not known.
9. Record `ffprobe -v error -show_format -show_streams` output in `evidence/gate/g1/clip-info.txt`.

## Acceptance criteria

- Either `published/PROVENANCE.md` has a complete entry (every field above filled from a page that was opened) and the clip duration is between 60 and 90 seconds by `ffprobe`, or the entry says **Decision pending** with at least two options, the checks for the owner, and no rights claim.
- The rights statement is quoted from the source page, with URL and date, never paraphrased into a stronger claim.
- The clip file is not in git (`git status` shows nothing under `tmp-media/`).
- Clip duration D satisfies 60 <= D <= 90 seconds.

## Verification commands

Run from the repository root:

- `ffprobe -v error -show_entries format=duration -of csv=p=0 tmp-media/clip.mp4` (value between 60 and 90)
- `sha256sum tmp-media/clip.mp4` matches the value in `published/PROVENANCE.md`
- `npm run style:check`
- `npm run links:check`

Also run before the last commit: `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run style:check`, `npm run kiro:check`, `npm run spec:check`, `npm run links:check`, `npm run ui:contrast`, `npm run tokens:check`. Report each result as it was.

## Time box

1.5 hours. If the time box ends before the acceptance criteria are met, stop, save what exists, and report what is missing.

## Risks and stop rule

- The only candidates have unclear terms. Stop rule: after 1 hour, record Decision pending and use an owner-made or CC0 clip for the spike so the gate is not blocked. The gate tests the pipeline, not the film.
- A restoration or score has separate terms. Record it; do not assume.

## Evidence to save

Evidence goes under `evidence/` with the paths below, and file names start with the run date (`YYYY-MM-DD`) where a run is involved. Save raw files, redacted per `evidence/README.md`.

- `evidence/gate/g1/clip-info.txt`.
- `published/PROVENANCE.md` entry (committed).

## Commit suggestions

One concern per commit. Suggested subjects, in order:

- `docs: record provenance and rights note for the gate clip`
- `docs: record gate clip ffprobe output`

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
