# Gate task packets

**Status:** Planned. Nothing in this file has been run. These are instructions for implementation work the owner will do later. Result columns in `docs/GATE.md` stay blank until a packet produces saved evidence.
**Owner:** suletetes
**Gate date:** 2026-11-13. The scorecard and decision rule are in [`docs/GATE.md`](GATE.md).
**Related:** umbrella tasks T-013 to T-019 in [`tasks.md`](../.kiro/specs/ghost-narrator/tasks.md), [`IMPLEMENT.md`](../IMPLEMENT.md).

## What this is

Each packet is one self-contained prompt in [`docs/kiro-prompts/`](kiro-prompts/) that the owner pastes into Kiro. The packets turn the umbrella gate tasks T-013 to T-018 into smaller pieces with measurable acceptance criteria, evidence paths and stop rules. They add no product code. Code that a packet asks for (small spike scripts, the minimal scheduler and codec) is written later, by the owner, in a Kiro session.

## Packet index in dependency order

| Order | Id | Title | Maps to | Gate item | Depends on | Hours | Prompt |
|---|---|---|---|---|---|---|---|
| 1 | T-GATE-01 | AWS account, budget alarms, role and one vision call | T-013 | G5 | none | 2 | [`T-GATE-01.md`](kiro-prompts/T-GATE-01.md) |
| 2 | T-GATE-02 | Cut a 60 to 90 second clip with provenance and rights note | T-026 (first half), prerequisite of T-014 | G1 (input), G2, G3 | none | 1.5 | [`T-GATE-02.md`](kiro-prompts/T-GATE-02.md) |
| 3 | T-GATE-06 | Minimal scheduler, WebVTT codec and properties P1, P2, P7 at 10,000 runs | T-017 through PC-T14 (the gate slice; needs the PC-T01 types it uses) | G4 | PC-T01, PC-T14 | 4 | [`T-GATE-06.md`](kiro-prompts/T-GATE-06.md) |
| 4 | T-GATE-09 | Outreach to at least 3 blind or low-vision contacts | T-016 | G7 | none | 1.5 | [`T-GATE-09.md`](kiro-prompts/T-GATE-09.md) |
| 5 | T-GATE-03 | ffmpeg spike: shots, merge, title-card spans, keyframes | T-014 (part), PC-T10 (spike form) | G1 (part) | T-GATE-02 | 3 | [`T-GATE-03.md`](kiro-prompts/T-GATE-03.md) |
| 6 | T-GATE-04 | Draft cues with the vision model and rating sheet | T-014 (G2 half) | G2 | T-GATE-01, T-GATE-02, T-GATE-03 | 3 | [`T-GATE-04.md`](kiro-prompts/T-GATE-04.md) |
| 7 | T-GATE-05 | Title-card OCR on at least 8 cards | T-015 | G3 | T-GATE-01, T-GATE-02, T-GATE-03 | 2 | [`T-GATE-05.md`](kiro-prompts/T-GATE-05.md) |
| 8 | T-GATE-07 | End to end clip to WebVTT under 5 minutes | T-014 (G1 half) | G1 | T-GATE-03, T-GATE-04, T-GATE-06 | 2 | [`T-GATE-07.md`](kiro-prompts/T-GATE-07.md) |
| 9 | T-GATE-08 | Cost per video minute from the G1 run | T-017 (G6 half), input to T-030 | G6 | T-GATE-07 | 1 | [`T-GATE-08.md`](kiro-prompts/T-GATE-08.md) |
| 10 | T-GATE-10 | Fill the scorecard, apply the decision rule, record the ADR | T-018 | G1 to G7 (decision) | T-GATE-04, T-GATE-05, T-GATE-06, T-GATE-07, T-GATE-08, T-GATE-09 | 1 | [`T-GATE-10.md`](kiro-prompts/T-GATE-10.md) |
| 11 | T-GATE-11 | Review generated Stitch screens against the UI audit prompt | T-019 follow-up | None (UI review, not a G item) | none | 2 | [`T-GATE-11.md`](kiro-prompts/T-GATE-11.md) |

Total time boxes: 23 hours across 11 packets. Packets with no dependency (T-GATE-01, T-GATE-02, T-GATE-09, T-GATE-11) can run in parallel sessions or in any order among themselves.

## Dependency graph

```mermaid
flowchart TD
  TGATE02 --> TGATE03
  TGATE01 --> TGATE04
  TGATE02 --> TGATE04
  TGATE03 --> TGATE04
  TGATE01 --> TGATE05
  TGATE02 --> TGATE05
  TGATE03 --> TGATE05
  TGATE03 --> TGATE07
  TGATE04 --> TGATE07
  TGATE06 --> TGATE07
  TGATE07 --> TGATE08
  TGATE04 --> TGATE10
  TGATE05 --> TGATE10
  TGATE06 --> TGATE10
  TGATE07 --> TGATE10
  TGATE08 --> TGATE10
  TGATE09 --> TGATE10
```

## Mapping to umbrella and focused task ids

The umbrella ids are the ones `spec:check` validates. The T-GATE ids are packet ids only and are not defined in `tasks.md`.

| Packet | Umbrella task | Focused tasks it overlaps | Notes |
|---|---|---|---|
| T-GATE-01 | T-013 | none | Settles D-007. Produces the G5 evidence. |
| T-GATE-02 | T-026 (first half) | none | Provenance and rights note for one clip. The demo bundle itself stays with T-026. |
| T-GATE-03 | T-014 | PC-T10 (spike form only) | Throwaway scripts under `scripts/gate/`. The real ffmpeg wrappers are PC-T10. |
| T-GATE-04 | T-014 | none | G2 half of T-014. Product drafter is T-021. |
| T-GATE-05 | T-015 | none | Product `readCard` is in T-021. |
| T-GATE-06 | T-017 | PC-T14 (gate slice); PC-T02, PC-T04 and PC-T05 finish it | Gate-sized slice. T-017 depends on PC-T14 only, so the gate never waits for tasks that T-020 owns after the gate. |
| T-GATE-07 | T-014 | none | G1 half of T-014. |
| T-GATE-08 | T-017 | none | G6 half of T-017. Feeds T-030. |
| T-GATE-09 | T-016 | none | G7. |
| T-GATE-10 | T-018 | none | Applies the decision rule, writes the gate ADR under the next free number (0016 or later). |
| T-GATE-11 | T-019 (follow-up) | BS-T01 (token wiring) later | Review only. Nothing is built from the screens before this log exists. |

Traceability: every row in `.kiro/specs/ghost-narrator/traceability.md` stays Not started. A row changes only in the commit that adds the code and a passing test for it, and the evidence column then names the commit.

## Shared conventions

- **Evidence paths** follow `docs/GATE.md`: `evidence/gate/g1/` to `evidence/gate/g7/`. Property-test failures go in `evidence/pbt/`. UI review output goes in `evidence/ui-review/`. Run files start with the run date.
- **Spike code** lives in `scripts/gate/` so Vitest (`scripts/**/*.test.ts`), ESLint and the style gate already cover it. It is plain Node, has no new dependency unless the owner approves one, and never contains a credential.
- **Local media** lives in `tmp-media/`, which `.gitignore` already ignores. Source video and frames are not committed unless the owner decides so and states the size.
- **Test first** for every packet that writes code: write the test, show it failing, then implement.
- **Honesty**: a number goes in a document only if a saved file produces it. A step that did not run is reported as not run. See `.kiro/steering/honesty.md`.
- **Commits**: atomic, conventional, authored and committed as suletetes (`sulea841@gmail.com`), no Co-authored-by trailer. The identity is passed with `git -c user.name=... -c user.email=...` and never written to git config.
- **Decisions that stay open** until a packet settles them: which print to use (T-GATE-02), which Bedrock vision model (T-GATE-01, D-007), scheduler algorithm (D-005, PC-T05), build or fall back (T-GATE-10).

## Packet sections

Every file in `docs/kiro-prompts/` has these sections, and `scripts/check-gate-tasks.test.ts` fails if one is missing: Read first, Goal, Gate item, Prerequisites, Files to create or edit, Steps, Acceptance criteria, Verification commands, Time box, Risks and stop rule, Evidence to save, Commit suggestions, Rules for this task.

## Packet summaries

### T-GATE-01 AWS account, budget alarms, role and one vision call

- **Gate item:** G5. **Time box:** 2 hours. **Depends on:** none.
- **Goal:** The maintainer's own AWS account is ready for the gate: budget alarms exist, a short-lived credential path exists, no key is in any file, and one vision model call with one image frame has succeeded with the model id read from `BEDROCK_MODEL_ID`. This also settles decision D-007 (which Bedrock vision model).
- **Pass rule:** One successful vision call from the maintainer's own account with the model id read from `BEDROCK_MODEL_ID`, redacted log saved; budgets at 25 and 50 USD exist.
- **Prompt:** [`docs/kiro-prompts/T-GATE-01.md`](kiro-prompts/T-GATE-01.md)

### T-GATE-02 Cut a 60 to 90 second clip with provenance and rights note

- **Gate item:** G1 (input), G2, G3. **Time box:** 1.5 hours. **Depends on:** none.
- **Goal:** One clip of 60 to 90 seconds taken from a public-domain print of Nosferatu (1922), with recorded provenance and a rights note, ready for the spike. If a specific print cannot be chosen with confidence, the task ends as Decision pending with options and a way to check, and no rights claim is made.
- **Pass rule:** A clip of 60 to 90 s by `ffprobe` with a complete provenance entry quoted from a page that was opened, or a Decision pending entry with at least two options and no rights claim.
- **Prompt:** [`docs/kiro-prompts/T-GATE-02.md`](kiro-prompts/T-GATE-02.md)

### T-GATE-06 Minimal scheduler, WebVTT codec and properties P1, P2, P7 at 10,000 runs

- **Gate item:** G4. **Time box:** 4 hours. **Depends on:** none.
- **Goal:** A minimal pure scheduler and WebVTT serializer and parser exist in `core`, with property tests P1, P2 and P7 written first and passing 10,000 fast-check runs each, plus a check that every approved cue is placed, unplaced with a reason, or covered by a labeled pause.
- **Pass rule:** P1, P2 and P7 each pass 10,000 fast-check runs, and every approved cue is placed, unplaced with a reason, or in a labeled pause.
- **Prompt:** [`docs/kiro-prompts/T-GATE-06.md`](kiro-prompts/T-GATE-06.md)

### T-GATE-09 Outreach to at least 3 blind or low-vision contacts

- **Gate item:** G7. **Time box:** 1.5 hours. **Depends on:** none.
- **Goal:** Send a short, respectful request for feedback on the approach to at least 3 blind or low-vision people the maintainer already has a reason to contact, and record the messages and any replies honestly. A reply is not required by the gate date.
- **Pass rule:** Messages sent to at least 3 blind or low-vision contacts, redacted copies saved, replies recorded only as received and with permission to quote.
- **Prompt:** [`docs/kiro-prompts/T-GATE-09.md`](kiro-prompts/T-GATE-09.md)

### T-GATE-03 ffmpeg spike: shots, merge, title-card spans, keyframes

- **Gate item:** G1 (part). **Time box:** 3 hours. **Depends on:** T-GATE-02.
- **Goal:** On the gate clip, measure shot detection at four thresholds, apply a 1 second merge, find black-span title cards, and extract one keyframe per merged shot. The result feeds T-GATE-04, T-GATE-05 and T-GATE-07, and it checks the earlier research numbers against this clip.
- **Pass rule:** Counts at thresholds 0.08, 0.15, 0.25 and 0.35 with and without the 1 s merge, black spans listed, one keyframe per merged shot, stage times in seconds.
- **Prompt:** [`docs/kiro-prompts/T-GATE-03.md`](kiro-prompts/T-GATE-03.md)

### T-GATE-04 Draft cues with the vision model and rating sheet

- **Gate item:** G2. **Time box:** 3 hours. **Depends on:** T-GATE-01, T-GATE-02, T-GATE-03.
- **Goal:** Draft at least 20 audio-description cues from the gate clip's keyframes with the vision model, using a cast list and the previous cues as context, and produce a rating sheet so a person can rate each cue. The result decides G2. The model never rates its own output.
- **Pass rule:** At least 20 cues rated by a person; usable share at least 60 percent and wrong or misleading share at most 15 percent, recomputed from `ratings.csv`.
- **Prompt:** [`docs/kiro-prompts/T-GATE-04.md`](kiro-prompts/T-GATE-04.md)

### T-GATE-05 Title-card OCR on at least 8 cards

- **Gate item:** G3. **Time box:** 2 hours. **Depends on:** T-GATE-01, T-GATE-02, T-GATE-03.
- **Goal:** Read at least 8 title cards with the vision model and measure word accuracy against a hand transcription, using an exact word match rule fixed before the run.
- **Pass rule:** At least 8 title cards; pooled exact word accuracy at least 90 percent against a hand transcription committed before the model run.
- **Prompt:** [`docs/kiro-prompts/T-GATE-05.md`](kiro-prompts/T-GATE-05.md)

### T-GATE-07 End to end clip to WebVTT under 5 minutes

- **Gate item:** G1. **Time box:** 2 hours. **Depends on:** T-GATE-03, T-GATE-04, T-GATE-06.
- **Goal:** Run the whole spike pipeline once on the 60 to 90 s clip, from the start marker to a written WebVTT file, and time it with a stopwatch log. Pass if wall-clock time is under 5 minutes (300 seconds).
- **Pass rule:** Wall-clock time from the stated start marker to WebVTT written is under 300 seconds on a 60 to 90 s clip, with the log saved.
- **Prompt:** [`docs/kiro-prompts/T-GATE-07.md`](kiro-prompts/T-GATE-07.md)

### T-GATE-08 Cost per video minute from the G1 run

- **Gate item:** G6. **Time box:** 1 hours. **Depends on:** T-GATE-07.
- **Goal:** Compute and write down cost per video minute from the real usage of the G1 run, with every input shown, and update `docs/COST.md` so the Not measured row names the measured figure and its evidence path.
- **Pass rule:** A cost per video minute figure in USD computed from the G1 run usage, with inputs, unit prices with dates, and excluded services shown.
- **Prompt:** [`docs/kiro-prompts/T-GATE-08.md`](kiro-prompts/T-GATE-08.md)

### T-GATE-10 Fill the scorecard, apply the decision rule, record the ADR

- **Gate item:** G1 to G7 (decision). **Time box:** 1 hours. **Depends on:** T-GATE-04, T-GATE-05, T-GATE-06, T-GATE-07, T-GATE-08, T-GATE-09.
- **Goal:** Fill `docs/GATE.md` from saved evidence only, apply the decision rule exactly as written, and record the decision as an ADR under the next free number (0016 or later).
- **Pass rule:** Every Result cell traces to a saved file, the decision follows the rule with unchanged thresholds, and the gate ADR is indexed.
- **Prompt:** [`docs/kiro-prompts/T-GATE-10.md`](kiro-prompts/T-GATE-10.md)

### T-GATE-11 Review generated Stitch screens against the UI audit prompt

- **Gate item:** None (UI review, not a G item). **Time box:** 2 hours. **Depends on:** none.
- **Goal:** Before anything is built from the Stitch screens, review each generated screen against `ghost-narrator-ui/UI_AUDIT_PROMPT.md` and record the result in `ghost-narrator-ui/REVIEW_LOG.md` using only the labels Verified, Partial, Not verified and Blocked.
- **Pass rule:** Every row for every existing screen carries exactly one of Verified, Partial, Not verified, Blocked, with evidence for Verified and Partial.
- **Prompt:** [`docs/kiro-prompts/T-GATE-11.md`](kiro-prompts/T-GATE-11.md)
