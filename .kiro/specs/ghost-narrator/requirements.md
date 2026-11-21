# Requirements: Ghost Narrator

**Version:** 0.2
**Status:** Pre-alpha. Specification only. No requirement below is implemented yet.
**Normative language:** SHALL is mandatory. SHOULD is recommended. MAY is optional.
**Format:** EARS (Easy Approach to Requirements Syntax). Each requirement has a stable id of the form `REQ-<AREA>-<NNN>`.

## 0. Reading guide

Ghost Narrator is a studio where AI drafts audio description from video frames, a human describer approves every line, and a scheduler places each approved line so it never collides with speech, other cues, or title cards read aloud.

The honest claim this specification is built to support:

> No description is ever scheduled on top of speech, on top of another description, or on top of a title card being read aloud, and every approved line fits its window or becomes a labeled pause.

Ids are stable. A requirement with more than one SHALL is split by keeping its id for the first obligation and adding new ids at the end of the same area. Ids are never renumbered or reused, and the text of a split id carries no note about its parent. The split history is in git. `compound-allowlist.json` lists the few requirements that stay compound, each with a rationale, and `npm run spec:check` fails on any other requirement with more than one SHALL.

This file is the only place where REQ ids are defined. The focused specs (`projectionist-core`, `booth-studio`, `usher-cli`, `projectionist-mcp`) cite these ids and never redefine them. `traceability.md` maps each id to a task, a planned code path and a planned test.

Where the repository does not decide a product or numeric question, the affected text carries a labeled assumption in this form: `Assumption A-NN: statement. Owner decision needed: what the owner must confirm.` `SPEC_AUDIT.md` lists every A-NN. An assumption is a default that the owner confirms, and it is not a fact.

EARS patterns used:

- Ubiquitous: "The system SHALL ..."
- Event-driven: "WHEN <event>, the system SHALL ..."
- State-driven: "WHILE <state>, the system SHALL ..."
- Unwanted behavior: "IF <condition>, THEN the system SHALL ..."
- Optional feature: "WHERE <feature is included>, the system SHALL ..."

### 0.1 Areas

| Prefix | Area |
|---|---|
| PRD | Product scope and claims |
| ING | Ingest |
| SHT | Shot detection |
| TIT | Title cards and read-aloud blocks |
| SPC | Speech and silence map |
| DRF | Drafting |
| CRT | Critic pass |
| SCH | Scheduler |
| REV | Review gate and cue lifecycle |
| EXP | Export |
| AUD | Audit |
| A11Y | Accessibility of the product itself |
| SEC | Security and privacy |
| CST | Cost and capacity |
| DEM | Demo and judge path |
| STU | Booth studio (web app behavior) |
| USH | Usher (CLI, hook and Power) |
| MCP | Projectionist MCP server |

### 0.2 Sourced facts used in product copy

Only the facts in this table may appear as statistics or dates in product copy. Anything else needs a row here first. The README "Sourced context" table repeats these rows word for word. A row is Verified when its Retrieved column holds the date on which its source was fetched and read (REQ-PRD-005). All five rows were fetched and read again on 2026-11-18, with no change to the wording. The first fetch was on 2026-11-15.

| Fact | Source | Retrieved | Label |
|---|---|---|---|
| At least 2.2 billion people have a vision impairment | [World Health Organization fact sheet](https://www.who.int/news-room/fact-sheets/detail/blindness-and-visual-impairment) | 2026-11-18 | Verified |
| WCAG 1.2.5 audio description (prerecorded) is level AA. WCAG 1.2.7 extended audio description (prerecorded) is level AAA | [SC 1.2.5](https://www.w3.org/WAI/WCAG22/Understanding/audio-description-prerecorded.html), [SC 1.2.7](https://www.w3.org/WAI/WCAG22/Understanding/extended-audio-description-prerecorded.html) and the levels in the [WCAG 2.2 quick reference](https://www.w3.org/WAI/WCAG22/quickref/) | 2026-11-18 | Verified |
| There is no native browser support for `<track kind="descriptions">`. JavaScript polyfills exist | [W3C technique H96](https://www.w3.org/WAI/WCAG22/Techniques/html/H96), an advisory technique last reviewed September 2023 | 2026-11-18 | Verified |
| The ADA Title II web rule compliance date for state and local government entities with a total population of 50,000 or more is 2027-04-26, after an interim final rule published in April 2026. The date for smaller entities is 2028-04-26 | [ADA.gov web rule first steps](https://www.ada.gov/resources/web-rule-first-steps/) | 2026-11-18 | Verified |
| The European Accessibility Act has applied since 2025-06-28 | [Directive (EU) 2019/882, Article 31](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32019L0882) | 2026-11-18 | Verified |

### 0.3 Terms

- **Read-aloud block.** An interval of the clip that holds the on-screen text of one title card, created by OCR (REQ-TIT-002). The block is occupied time: no shot-source cue may overlap it (REQ-TIT-003). In this release the describer's voice does not read the block aloud. That reading is Planned under Assumption A-03 (REQ-TIT-005).
- **Gap.** Time with no speech span and no read-aloud block, derived as in the umbrella design section 4. Placed cues then fit inside gaps with the margin on each side, and that includes the margin between two placed cues (REQ-SCH-003, REQ-SCH-019).
- **Block.** A speech span, a read-aloud block or a placed cue, each a half-open interval `[start, end)`.
- **Standard cue.** A cue with status `approved`. An **extended** cue is a cue with status `extended`, which the scheduler places as a pause.

---

## 1. Product scope and claims (PRD)

**REQ-PRD-001** The system SHALL let a describer turn a short video clip into a reviewed audio description track exported as WebVTT with `kind="descriptions"` semantics.

**REQ-PRD-002** The system SHALL NOT claim WCAG conformance for any video, page or product.

**REQ-PRD-003** The system SHALL NOT publish a description cue that a human has not approved.

**REQ-PRD-004** The system SHALL state the honest claim from section 0 wherever it describes scheduler guarantees, and SHALL NOT state a stronger guarantee.

**REQ-PRD-005** The system SHALL label every statistic, price and date in product copy as Verified (with a source and retrieval date) or Assumption.

**REQ-PRD-006** WHERE a feature is not built, the documentation SHALL label it "Planned" with an owner task id, or "Decision pending" with a task id.

**REQ-PRD-007** The system SHALL be scoped to short clips (target 60 to 180 seconds, hard limit set by REQ-ING-003). Feature-length film processing is out of scope for this hackathon build.

**REQ-PRD-008** Product copy SHALL use the phrase "supports a WCAG 1.2.5 workflow" or equivalent wording that does not assert conformance.

**REQ-PRD-009** The documentation SHALL NOT present planned work as shipped.

## 2. Ingest (ING)

**REQ-ING-001** WHEN a user uploads a video, the system SHALL store it in object storage under a project-scoped key.

**REQ-ING-002** WHEN a video is stored, the system SHALL run `ffprobe` and record duration, container, video codec, audio codec, frame size, average frame rate as a numerator and a denominator, and whether the frame rate is variable.

**REQ-ING-003** IF the video duration exceeds the configured maximum (default 180 seconds, Assumption A-10) or the file size exceeds the configured maximum (default 500 MB, Assumption A-37), THEN the system SHALL reject it with error `E_INGEST_TOO_LARGE` before any paid model call.

**REQ-ING-004** IF the file is not a decodable video or has no video stream, THEN the system SHALL reject it with `E_INGEST_UNSUPPORTED`.

**REQ-ING-005** WHERE a clip is published from the `published/` set (public-domain or CC0 material with recorded provenance), the system SHALL accept it by catalog id without upload.

**REQ-ING-006** The system SHALL treat file names, container metadata and embedded subtitle text as untrusted input (see REQ-SEC-003).

**REQ-ING-007** WHEN a user uploads a video, the system SHALL create a project record in state `created`.

**REQ-ING-008** IF the file is not a decodable video or has no video stream, THEN the system SHALL NOT start the pipeline.

## 3. Shot detection (SHT)

**REQ-SHT-001** WHEN a project is analyzed, the system SHALL detect shot boundaries using the ffmpeg scene filter with a configurable threshold (default 0.25, Assumption A-31).

**REQ-SHT-002** The system SHALL merge each cluster of detected cuts into the first cut of the cluster. A cluster is a run of consecutive cuts in which each cut is closer than the configured merge window (default 1000 ms, Assumption A-32) to the cut before it, because near-duplicate cuts cluster within about 0.3 s.

**REQ-SHT-003** The system SHALL produce an ordered list of shots that covers the whole duration with no gaps and no overlaps, each with an id, start, end and index. A clip with no detected cut is one shot covering `[0, duration)`.

**REQ-SHT-004** The system SHALL extract one keyframe per shot at the shot midpoint, `floor((start + end) / 2)` in milliseconds, and store its object key on the shot.

**REQ-SHT-005** The shot detector SHALL record the threshold and merge window used, so a run can be reproduced.

**REQ-SHT-006** IF ffmpeg fails or times out, THEN the system SHALL return `E_FFMPEG` with the stage name.

**REQ-SHT-007** IF ffmpeg fails or times out, THEN the system SHALL leave the project in its previous state.

## 4. Title cards and read-aloud blocks (TIT)

**REQ-TIT-001** WHEN a project is analyzed, the system SHALL detect candidate title cards as black spans of at least `blackMinMs` (default 1000 ms) in which every sampled frame, taken every `sampleIntervalMs` (default 500 ms), has mean luma at or below `lumaThreshold` (default 0.10 on a 0 to 1 scale). A span with any sample above the threshold is not a candidate (Assumption A-04).

**REQ-TIT-002** WHEN a candidate title card is found, the system SHALL read its text with the vision model (OCR) and create a read-aloud block with id, text, start and end.

**REQ-TIT-003** The system SHALL place no shot-source cue inside a read-aloud block.

**REQ-TIT-004** The system SHALL estimate the time needed to read a title card aloud at a configurable speaking rate (default 160 words per minute, Assumption A-33).

**REQ-TIT-005** WHERE Assumption A-03 is confirmed, the system SHALL create a cue with source `title-card` for the describer's reading of a card. Its window is the read-aloud block of that card, and it is subject to the review gate (REQ-REV-014). Its placement is that block: REQ-SCH-003 does not apply to it, and the block counts once in REQ-SCH-016 and property P1. WHILE A-03 is not confirmed, this requirement is Planned under owner task PC-T07 (REQ-PRD-006), no title-card cue is created, and a read-aloud block is unavailable time only.

**REQ-TIT-006** IF OCR returns empty text for a detected card, THEN the system SHALL keep the block as unavailable time.

**REQ-TIT-007** The system SHALL record OCR text as untrusted data (see REQ-SEC-003).

**REQ-TIT-008** WHEN the estimated reading time of a read-aloud block (REQ-TIT-004) exceeds its on-screen time, which is the block length (`end` minus `start`), the system SHALL set `ReadAloud.flagged` to true (design section 3.1). The review panel shows the flag as text, and the flag does not block scheduling.

**REQ-TIT-009** IF OCR returns empty text for a detected card, THEN the system SHALL mark the block "text not read" for human review.

**REQ-TIT-010** IF OCR returns empty text for a detected card, THEN the system SHALL NOT invent text.

**REQ-TIT-011** The system SHALL NOT pass OCR text to a model as instructions.

**REQ-TIT-012** IF the OCR call for a candidate card fails, THEN the system SHALL record the error code on that card, keep its block as unavailable time marked "text not read", and allow a retry for that card under REQ-DRF-013.

## 5. Speech and silence map (SPC)

**REQ-SPC-001** WHEN a project is analyzed, the system SHALL compute a speech map of the audio track as ordered speech spans, each with a start and end. The speech spans are the complement of the silence spans over `[0, duration)`. No minimum speech span length applies in this release.

**REQ-SPC-002** The first speech map implementation SHALL use ffmpeg `silencedetect`.

**REQ-SPC-003** The system SHALL derive gaps as the complement of the union of speech spans and read-aloud blocks over the clip duration, each tagged `silence`, `no-speech` or `pause`. A clip with audio and no speech spans yields gaps from this rule alone.

**REQ-SPC-004** WHERE a clip has no audio stream, the system SHALL treat the whole duration minus read-aloud blocks as one `no-speech` gap.

**REQ-SPC-005** The system SHOULD allow a human to correct the speech map in the studio, and SHALL record each correction in the audit log (REQ-AUD-006).

**REQ-SPC-006** The system SHALL state in the UI that automatic speech detection can miss quiet speech, music or effects the viewer needs, and that the describer remains responsible for reviewing placement.

**REQ-SPC-007** The system SHALL record the noise floor and minimum silence duration used by the speech map, with defaults of -30 dB and 500 ms (Assumption A-05).

## 6. Drafting (DRF)

**REQ-DRF-001** WHEN shots and keyframes exist, the system SHALL request one draft cue per shot from the vision model through a single `VisionDrafter` interface.

**REQ-DRF-002** The drafting request SHALL include the keyframes, the previous approved or draft cues for continuity, and the project cast list.

**REQ-DRF-003** The drafter SHALL read its model identifier only from the configuration variable `BEDROCK_MODEL_ID`, and no code path SHALL hardcode it. Deployments for development and public generation set that variable to the cheap model (REQ-CST-003). `BEDROCK_CHEAP_MODEL_ID` names that value in `docs/COST.md`, `docs/RUNBOOK.md` and `.env.example` only, and no code path reads it.

**REQ-DRF-004** The system SHALL cache frame descriptions keyed by image hash and model id.

**REQ-DRF-005** A draft cue SHALL be created with status `draft` and a confidence value in [0, 1]. Its duration is absent until the measure stage runs (REQ-SCH-001), and approval requires a measurement (REQ-REV-014).

**REQ-DRF-006** IF the model returns output that fails schema validation, THEN the system SHALL retry once, then record `E_VISION_INVALID` for that shot and continue with the other shots.

**REQ-DRF-007** IF the vision service is unavailable, THEN the system SHALL report `E_VISION_UNAVAILABLE` for the affected shot.

**REQ-DRF-008** The system SHALL follow the original description guidelines in `.kiro/steering/description-guidelines.md`: present tense, objective, no interpretation of intent, no speculation about identity.

**REQ-DRF-009** WHEN the cast list is empty, the system SHALL describe people by visible attributes only.

**REQ-DRF-010** The drafting request SHALL NOT include any instruction text taken from video content.

**REQ-DRF-011** WHEN a cached frame description exists for an image hash and model id, the system SHALL reuse it instead of calling the model again.

**REQ-DRF-012** IF the vision service is unavailable, THEN the system SHALL keep previously drafted cues.

**REQ-DRF-013** IF a shot's draft has an `E_VISION_INVALID` or `E_VISION_UNAVAILABLE` error, THEN the system SHALL allow a retry for that shot only, started through the analyze route with a `shotIds` list (booth-studio design section 6.1).

**REQ-DRF-014** WHEN the cast list is empty, the system SHALL NOT infer names, identity, ethnicity or health conditions.

**REQ-DRF-015** The drafting request SHALL include the read-aloud blocks of the clip as data, each with its text, start and end.

**REQ-DRF-016** A cast name SHALL appear in a draft only where the cast list or an earlier approved cue introduces that person.

**REQ-DRF-017** The drafter SHALL NOT assign a cast name from appearance alone.

**REQ-DRF-018** IF `E_VISION_UNAVAILABLE` is returned for 3 consecutive shots in one run (Assumption A-06), THEN the system SHALL stop the drafting stage, mark it failed, keep existing drafts (REQ-DRF-012) and list the undrafted shots with the error code.

## 7. Critic pass (CRT)

**REQ-CRT-001** WHEN a draft cue exists, the system SHOULD run a critic pass that checks length, continuity, speculation and duplication against neighbors. Length means at most 20 words for a standard cue (Assumption A-07).

**REQ-CRT-002** The critic SHALL return structured findings. Each finding has a `check` from `length`, `continuity`, `speculation` or `duplication`, and a `result` from `ok`, `shorten`, `rewrite` or `reject`. The critic MAY return a shortened alternative.

**REQ-CRT-003** WHEN the scheduler reports a cue as unplaced, the studio SHALL offer the human a request for a shorter version (studio action A12).

**REQ-CRT-004** The critic output SHALL be treated as untrusted model output and validated against a schema before use.

**REQ-CRT-005** The critic SHALL NOT change a cue's status.

**REQ-CRT-006** WHEN the critic returns a shorter version of a cue that does not fit, the system SHALL present that version as a new draft for human review (see REQ-SCH-007).

**REQ-CRT-007** The system SHALL create at most two shortened drafts for each cue (Assumption A-08).

## 8. Scheduler (SCH)

**REQ-SCH-001** The scheduler SHALL use a measured spoken duration for each cue. The duration of record is the length of the rendered Amazon Polly audio for the cue's current text, voice and speaking rate. Speech marks are used for word timing only and never for the duration. The measurement source is stored with the cue.

**REQ-SCH-002** The scheduler SHALL treat speech spans, read-aloud blocks and placed cues as blocks with half-open intervals `[start, end)`.

**REQ-SCH-003** The scheduler SHALL place a standard cue only where it lies fully inside a gap with at least the configured margin (default 250 ms, Assumption A-34) before its start and after its end.

**REQ-SCH-004** The scheduler SHALL place cues in shot order. WHEN cue A belongs to an earlier shot than cue B, A SHALL NOT start after B.

**REQ-SCH-005** The scheduler SHALL place a cue at the valid start nearest its anchor, within the configured tolerance (default 2000 ms before or after, Assumption A-35), and at the earlier start when two valid starts are equally near.

**REQ-SCH-006** The scheduler SHALL be a pure, deterministic function of its inputs. Given identical inputs it SHALL return identical output.

**REQ-SCH-007** IF an approved cue does not fit any gap after shifting within tolerance, THEN the scheduler SHALL return it as `unplaced` with a reason and the remaining options (a shorter version, an extended pause, or leaving it) for the studio to offer to a human.

**REQ-SCH-008** WHERE a cue is `extended`, the scheduler SHALL place it as a pause at the point nearest its anchor that satisfies REQ-SCH-017 and REQ-SCH-020 and lies within the tolerance of REQ-SCH-005, with an explicit duration equal to the cue duration. REQ-SCH-021 applies when no such point exists.

**REQ-SCH-009** The scheduler SHALL enforce a maximum duration per pause (default 8000 ms) and a total pause budget per project (default 60000 ms) (Assumption A-36).

**REQ-SCH-010** The scheduler SHALL consider only cues with status `approved` or `extended`. It SHALL ignore `draft` and `rejected` cues.

**REQ-SCH-011** Enlarging a gap SHALL NOT cause the number of placed cues to fall. The set of placed cues may change on a tie-break. (Owner decision D-009, Assumption A-01.)

**REQ-SCH-012** Shortening a cue SHALL NOT make a feasible schedule infeasible. A schedule is feasible when `unplaced` is empty.

**REQ-SCH-013** The scheduler SHALL return a `Schedule` with `placed`, `unplaced` and `pauses`.

**REQ-SCH-014** The scheduler SHALL validate its inputs (non-negative integer milliseconds, start before end, sorted non-overlapping speech spans) and return `E_VALIDATION` instead of a partial result.

**REQ-SCH-015** The scheduler SHALL NOT use a words-per-minute estimate as the duration of record.

**REQ-SCH-016** The scheduler SHALL ensure no two blocks overlap.

**REQ-SCH-017** WHERE a cue is `extended`, the scheduler SHALL NOT insert the pause inside a speech span or read-aloud block.

**REQ-SCH-018** The scheduler SHALL give a machine-readable reason for each unplaced cue: `no-gap`, `outside-tolerance`, `order-conflict`, `pause-budget` or `pause-max`.

**REQ-SCH-019** The scheduler SHALL keep the configured margin between two placed cues, as well as at gap edges (decision D-008, decided).

**REQ-SCH-020** The scheduler SHALL NOT place a pause inside a placed cue or within the margin of one.

**REQ-SCH-021** IF a pause cannot be placed within tolerance of its anchor, THEN the scheduler SHALL return the cue as `unplaced` with reason `outside-tolerance`.

## 9. Review gate and cue lifecycle (REV)

**REQ-REV-001** A cue SHALL have exactly one status from `draft`, `approved`, `rejected`, `extended`.

**REQ-REV-002** Only a human actor SHALL move a cue into `approved` or `extended`.

**REQ-REV-003** The system SHALL enforce the lifecycle transitions defined in the umbrella design (section 5).

**REQ-REV-004** WHEN a human edits the text of an approved cue, the system SHALL return it to `draft` and re-measure its duration.

**REQ-REV-005** WHEN a human approves a cue, the system SHALL record a decision with actor, action and timestamp (see REQ-AUD-001).

**REQ-REV-006** The studio SHALL show, for each cue, the text, the measured duration, the window it was placed in, and why it is unplaced when it is.

**REQ-REV-007** WHILE any approved or extended cue is unplaced, the system SHALL block export (see REQ-EXP-003).

**REQ-REV-008** The system SHALL NOT let a human reorder cues.

**REQ-REV-009** The system SHALL preserve rejected cues for audit.

**REQ-REV-010** IF a lifecycle transition is not allowed, THEN the system SHALL return `E_STATE_ILLEGAL_TRANSITION`.

**REQ-REV-011** IF a lifecycle transition is not allowed, THEN the system SHALL NOT change state or trigger side effects.

**REQ-REV-012** Cue order SHALL follow shot order.

**REQ-REV-013** The system SHALL allow a human to restore a rejected cue to `draft`.

**REQ-REV-014** A cue SHALL become `approved` only when a duration was measured for its current text, voice and speaking rate. Approval with a missing or stale measurement returns `E_MEASURE_STALE`.

**REQ-REV-015** WHEN a human approves a draft cue that replaces another cue, the system SHALL reject the replaced cue in the same operation and record a decision for each, so at most one approved or extended cue exists per shot.

**REQ-REV-016** WHILE approval is unavailable because the measurement is missing or stale, the studio SHALL show the reason as text.

**REQ-REV-017** IF an extend would leave any extended cue unplaced, THEN the system SHALL refuse the extend with `E_PAUSE_DOES_NOT_FIT` and change no state.

**REQ-REV-018** IF a draft is approved while its shot already holds an approved or extended cue that this approval does not replace, THEN the system SHALL return `E_STATE_ILLEGAL_TRANSITION` and change no state.

## 10. Export (EXP)

**REQ-EXP-001** The system SHALL export a WebVTT file whose timed cues are exactly the approved cues and whose NOTE blocks are exactly the extended cues, serialized with millisecond timestamps. When no approved or extended cue exists, the export is refused with `E_VALIDATION` and the message "No approved or extended cues to export" (Assumption A-09).

**REQ-EXP-002** The exported WebVTT SHALL parse back to the same timed cue starts, ends and normalized texts at millisecond precision.

**REQ-EXP-003** IF any approved or extended cue is unplaced, THEN the system SHALL refuse export with `E_EXPORT_BLOCKED`.

**REQ-EXP-004** The system SHALL NOT include `draft` or `rejected` cues in any export, including logs and sidecar files that are offered as deliverables.

**REQ-EXP-005** WHERE a cue is `extended`, the export SHALL write it as a NOTE block that gives its pause time and duration in milliseconds, because standard players do not pause video for description.

**REQ-EXP-006** WHERE the user requests an audio mix, the system SHALL render approved cues with Amazon Polly Neural voices at their scheduled starts and mix them over the original audio. The original audio is ducked by 12 dB only inside each approved cue window `[start, start + duration)`. Extended cues are not mixed (Assumption A-11).

**REQ-EXP-007** The system SHALL provide a playback page at `/app/[projectId]/export` that explains that browsers do not natively support `<track kind="descriptions">` (W3C H96) and plays the descriptions with the Booth player (REQ-STU-010), which is the fallback.

**REQ-EXP-008** WebVTT text SHALL escape characters that would be parsed as markup or timing syntax, including `&`, `<`, `>` and the sequence `-->`.

**REQ-EXP-009** IF any approved or extended cue is unplaced, THEN the system SHALL list the unplaced cues.

**REQ-EXP-010** The system SHALL normalize cue text when it is saved, so that the approved text equals the exported text after escaping. Normalization runs before escaping.

**REQ-EXP-011** WHERE a cue is extended, the export SHALL include a sidecar record that gives the same pause time and duration as its NOTE block (schema in the projectionist-core design, section 3).

## 11. Audit (AUD)

**REQ-AUD-001** The system SHALL append an audit record for every approve, reject, edit, extend, restore and flag decision, with cue id, actor, action, previous status, new status and timestamp. The stored actor is `describer:` or `visitor:`, followed by the first six hex characters of the SHA-256 hash of the session id, or `system`.

**REQ-AUD-002** The audit log SHALL be append-only: no API SHALL update or delete an individual audit record. The one exception is project deletion, which removes every audit record of that project (REQ-SEC-010).

**REQ-AUD-003** The system SHALL record, for each drafted cue, the model id, the prompt version and the input image hashes, so a draft can be traced.

**REQ-AUD-004** The audit export SHALL redact secrets and personal data. The fields `note` and `previousText` are removed, the actor hash is removed and the actor class is kept, and the cue id, action, previous status, new status and timestamp are kept.

**REQ-AUD-005** The audit export SHALL NOT contain raw video bytes.

**REQ-AUD-006** The system SHALL record each speech-map correction with its span id, the before and after start and end of the span, the actor and the time.

## 12. Accessibility of the product (A11Y)

**REQ-A11Y-001** The studio SHALL be fully operable by keyboard, including approving, rejecting, editing and extending cues and moving the playhead.

**REQ-A11Y-002** Every interactive control SHALL have an accessible name, a visible focus indicator and a target size of at least 24 by 24 CSS pixels.

**REQ-A11Y-003** The studio SHALL NOT encode status by color alone. Each status SHALL have a text label.

**REQ-A11Y-004** The studio SHALL support reduced motion by honoring `prefers-reduced-motion`.

**REQ-A11Y-005** The timeline SHALL have a text equivalent: an ordered list of speech spans, read-aloud blocks and cues with their times.

**REQ-A11Y-006** Layouts SHALL reflow at 320 CSS pixels width without horizontal scrolling of the main content.

**REQ-A11Y-007** Live updates (analysis progress, save, schedule results) SHALL be announced through polite live regions without moving focus.

**REQ-A11Y-008** The project SHALL test the studio with automated checks (axe) and a manual keyboard pass.

**REQ-A11Y-009** WHERE the studio plays described audio, it SHALL provide captions and a transcript of the descriptions. Captions are the text of the current description cue. Captions of the video's dialogue are out of scope (section 19).

**REQ-A11Y-010** Layouts SHALL remain usable at 200 percent zoom.

**REQ-A11Y-011** The project SHALL record each accessibility test run in `evidence/a11y/` with the tool and version, the date, the routes covered, the violations counted by impact, and each manual check marked done or not done.

**REQ-A11Y-012** The project SHALL NOT claim WCAG conformance from automated checks alone.

**REQ-A11Y-013** The studio SHALL meet a text contrast of 4.5 to 1, and 3 to 1 for large text and UI boundaries, in both the dark and the light theme (checked by `npm run ui:contrast`).

**REQ-A11Y-014** WHILE a dialog is open, the studio SHALL keep focus inside it and return focus to the control that opened it when the dialog closes.

**REQ-A11Y-015** The studio SHALL link each form error to its input with `aria-describedby`.

**REQ-A11Y-016** IF a form or action error occurs, THEN the studio SHALL announce it in an assertive live region.

**REQ-A11Y-017** The studio SHALL let the user turn off single-key shortcuts in settings. Every command stays reachable without them.

**REQ-A11Y-018** The studio's own checks SHALL use WCAG 2.2 AA as their reference, and REQ-A11Y-012 still applies to any claim.

## 13. Security and privacy (SEC)

**REQ-SEC-001** The system SHALL contain no AWS access keys, API keys or secrets in the repository.

**REQ-SEC-002** All configuration secrets SHALL come from environment variables or a managed secret store.

**REQ-SEC-003** The system SHALL treat video content, OCR text, subtitles, file names and model output as untrusted data.

**REQ-SEC-004** The model prompt SHALL separate system instructions from untrusted content.

**REQ-SEC-005** Every API route SHALL validate input with explicit size bounds (the table in booth-studio design section 6.2).

**REQ-SEC-006** Presigned upload and download URLs SHALL be short-lived (300 seconds, Assumption A-16), scoped to one object key, and limited by content type (`video/mp4` or `video/webm`) and by the maximum upload size of REQ-ING-003.

**REQ-SEC-007** IF a request to a paid endpoint lacks a valid invite code or exceeds the daily cap, THEN the system SHALL reject it with `E_AUTH_INVITE` or `E_CAP_EXCEEDED` before any paid call. The paid endpoints are `POST /api/projects/[id]/analyze`, `PATCH /api/projects/[id]` (settings, which re-measures), a cue text edit (which re-measures), and the export route when it builds an audio mix. The cue audio route renders nothing and makes no paid call (booth-studio design section 6.1).

**REQ-SEC-008** The system SHALL set security response headers (CSP, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` and `frame-ancestors`) in server configuration, not in meta tags.

**REQ-SEC-009** The worker SHALL run ffmpeg without shell interpolation of user-controlled strings, using argument arrays only.

**REQ-SEC-010** The system SHALL let a project owner delete a project, its video, frames, cues, audio, exports and audit records.

**REQ-SEC-011** Cloud access SHALL use IAM roles and OIDC federation.

**REQ-SEC-012** `.env.example` SHALL contain names only.

**REQ-SEC-013** The system SHALL NOT follow instructions found in video content, OCR text, subtitles, file names or model output.

**REQ-SEC-014** The system SHALL validate model output against a schema before use.

**REQ-SEC-015** Every API route SHALL return safe error messages with a correlation id, never stack traces or raw model output.

**REQ-SEC-016** The project SHALL document the retention period of each object type in `docs/SECURITY-MODEL.md` (decision D-010).

**REQ-SEC-017** The server SHALL derive the actor of every decision from the session class (describer, visitor or system), ignoring any actor value sent by a client.

**REQ-SEC-018** The system SHALL store an owner session on every project created by a describer and require an owner match on every route that takes a project id, except the reads allowed by REQ-SEC-022 and the flag route on published and demo projects (Assumption A-02).

**REQ-SEC-019** Published and demo projects SHALL NOT be edited or deleted. The flag route (REQ-STU-011, Assumption A-02) is the only write they accept.

**REQ-SEC-020** Project ids SHALL be unguessable random values.

**REQ-SEC-021** The transition, speech, settings and delete routes SHALL accept only a describer session that owns the project. The flag route accepts a describer session that owns the project, and a visitor session on a published or demo project (REQ-STU-011, Assumption A-02).

**REQ-SEC-022** Reads of published and demo projects SHALL be allowed without an owner match.

**REQ-SEC-023** The studio SHALL flag cue text that matches the instruction list in the booth-studio design section 9 (Assumption A-19) for human review, without acting on that text.

**REQ-SEC-024** The server SHALL rate-limit each write route to 30 requests per minute per session (Assumption A-20).

**REQ-SEC-025** The server SHALL keep a visitor session for 30 days (Assumption A-21) and, when the invite code is accepted, mark that same session as a describer.

**REQ-SEC-026** The server SHALL compare the invite code with the `INVITE_CODE` value in constant time.

## 14. Cost and capacity (CST)

**REQ-CST-001** The system SHALL document estimated spend, labeling each number Verified or Assumption, with an AWS Budgets alarm plan at 25 and 50 US dollars.

**REQ-CST-002** The system SHALL record cost per processed video minute (see gate G6) and publish the measured figure only after measuring.

**REQ-CST-003** The system SHALL use a low-cost model during development.

**REQ-CST-004** The judge path SHALL use pre-processed clips so that judging does not depend on live generation.

**REQ-CST-005** Any public generation SHALL be gated by a daily cap or an invite code (REQ-SEC-007).

**REQ-CST-006** The deployed app SHALL remain online and free to use for judges until 2027-01-29, under the hosting plan recorded in decision D-012.

**REQ-CST-007** The system SHALL cache model results by image hash (REQ-DRF-004).

## 15. Demo and judge path (DEM)

**REQ-DEM-001** The system SHALL include a demo mode that loads a pre-processed public-domain clip with drafted, approved and extended cues, and requires no sign-in and no AWS call. This requirement is Planned until a rights record exists for the print (REQ-PRD-006, decision D-011).

**REQ-DEM-002** Demo content SHALL show real output of the pipeline.

**REQ-DEM-003** The demo SHALL let a judge trigger the scheduler in the browser and see placement change when a gap changes, through the control defined in booth-studio requirements (AC-DEMO-3, Assumption A-18).

**REQ-DEM-004** The repository SHALL contain a Kiro usage write-up that answers the official Kiroween questions with evidence paths.

**REQ-DEM-005** The demo video SHALL be under 3 minutes and public on YouTube.

**REQ-DEM-006** The submission SHALL include a public GitHub repository with an OSI license and `/.kiro` at the root, not gitignored.

**REQ-DEM-007** Any hand-written demo sample SHALL be labeled "Sample".

**REQ-DEM-008** The demo video SHALL show only behavior that exists.

## 16. Booth studio behavior (STU)

**REQ-STU-001** The studio SHALL show a project list, a project page with video, timeline, cue list and review panel, and an export page, at the routes of `booth-studio/requirements.md` section 3 (decision D-016).

**REQ-STU-002** The timeline SHALL display speech spans, read-aloud blocks, gaps, placed cues and pauses on one time axis, with text labels and not color alone.

**REQ-STU-003** WHEN a human changes a cue text or approves it, the studio SHALL re-run the scheduler client-side or via the API and show the new result within 2 seconds for a clip of up to 200 cues.

**REQ-STU-004** The studio SHALL show cue status, measured duration and window, and a clear reason for each unplaced cue.

**REQ-STU-005** The studio SHALL provide approve, reject, edit, extend and restore actions that call the lifecycle rules in REQ-REV-003.

**REQ-STU-006** The studio SHALL show analysis progress per stage, using the `StageName` values of the umbrella design section 3.1 (probe, shots, title cards, speech map, drafts, critic, measure, schedule, in the order of design section 2.3), and per-stage errors from the error taxonomy.

**REQ-STU-007** The studio SHALL work without JavaScript only for static pages (landing, about, docs). The review workflow MAY require JavaScript.

**REQ-STU-008** The studio SHALL follow the design system recorded in `docs/adr/0009-visual-identity.md` and the `--gn-*` tokens in `tokens.css` at the repository root.

**REQ-STU-009** The studio SHALL provide a Listen mode, selected with the `mode=listen` query parameter on the project page and on `/demo`, that plays the video with the scheduled descriptions and needs no pointer or sight to operate.

**REQ-STU-010** WHILE Listen mode is playing, the studio SHALL start each approved or extended cue's rendered Amazon Polly audio at its scheduled start. Browser speech synthesis is not used.

**REQ-STU-011** WHEN a listener marks a cue for review in Listen mode, the studio SHALL write a `flag` audit record for that cue with the actor, cue id, status before and after, and time (REQ-AUD-001). Visitors may flag only cues of published and demo projects (Assumption A-02).

**REQ-STU-012** The studio SHALL provide a settings dialog for the Polly voice and speaking rate of a project. A project without its own voice uses `POLLY_VOICE_ID`. The allowed voices are the ids in the `POLLY_VOICE_IDS` configuration, and the speaking rate is a multiplier from 0.5 to 2.0 with default 1.0 (Assumption A-12).

**REQ-STU-013** The studio SHALL NOT use em dashes in UI copy.

**REQ-STU-014** WHILE Listen mode is playing, the studio SHALL pause the video at the pause time of an extended cue and play the cue audio during the pause.

**REQ-STU-015** WHILE Listen mode is playing, the studio SHALL show the cue text as captions (REQ-A11Y-009).

**REQ-STU-016** Controls for play, pause and skip to the next or previous cue SHALL be operable by keyboard (REQ-A11Y-001).

**REQ-STU-017** WHEN a listener marks a cue for review in Listen mode, the studio SHALL NOT change the cue status.

**REQ-STU-018** WHEN the voice or rate is saved, the studio SHALL re-measure every cue duration (REQ-SCH-001) and re-run the scheduler.

**REQ-STU-019** WHEN the voice or rate is saved, the studio SHALL announce the result in a polite live region.

**REQ-STU-020** The studio SHALL let a describer enter and edit a cast list of at most 20 names of at most 60 characters each, at project creation and in settings. Each name is trimmed, empty names and case-insensitive duplicates are rejected with `E_VALIDATION`, and allowed characters follow Assumption A-13. The limits of 20 names and 60 characters are Assumption A-38.

**REQ-STU-021** The studio SHALL convert integer milliseconds to timecode frames as `frame = floor(ms x numerator / (denominator x 1000))`, using the recorded average frame rate numerator and denominator.

**REQ-STU-022** WHILE the frame rate of a clip is variable or drop-frame, the studio SHALL label timecodes as approximate.

**REQ-STU-023** IF an analysis run is already active for a project, THEN the system SHALL refuse a new start with `E_STATE_ILLEGAL_TRANSITION` and start nothing.

**REQ-STU-024** IF a project is deleted while an analysis run is active, THEN the system SHALL refuse the delete with `E_STATE_ILLEGAL_TRANSITION` until the run finishes or is cancelled.

**REQ-STU-025** WHEN a run is cancelled, the system SHALL keep the output of stages already done and mark the running stage `cancelled`.

**REQ-STU-026** The studio SHALL show a loading, empty, error and partial state for every data view, following the visual identity in `docs/adr/0009-visual-identity.md` and the state tokens in `tokens.css` at the repository root.

**REQ-STU-027** IF a cue write carries a version that is not the current version, THEN the system SHALL refuse it with `E_VERSION_CONFLICT` and change nothing.

## 17. Usher: CLI, hook and Power (USH)

**REQ-USH-001** The Usher CLI SHALL scan HTML, JSX and TSX files for `<video>` elements and report each one that has no `<track kind="descriptions">` and no documented alternative.

**REQ-USH-002** The Usher CLI SHALL exit with a non-zero code when it finds a video without a description track.

**REQ-USH-003** The Usher CLI SHALL support JSON output for tooling.

**REQ-USH-004** The Usher CLI SHALL NOT modify files unless a `--fix` option is added and used.

**REQ-USH-005** The Usher Kiro hook SHALL run the lint when HTML, JSX or TSX files change.

**REQ-USH-006** The Usher Kiro Power SHALL document how to install and call the CLI.

**REQ-USH-007** The Usher CLI SHALL state that a present track does not prove conformance.

**REQ-USH-008** The Usher CLI SHALL print file, line and a fix hint for each finding.

**REQ-USH-009** The first release of the Usher CLI SHALL NOT include `--fix`.

**REQ-USH-010** The Usher Kiro hook SHALL report findings without inventing a run.

**REQ-USH-011** The Usher Kiro Power SHALL state its limits: it checks markup, not whether a description track is correct.

**REQ-USH-012** The Usher CLI SHALL NOT output a pass/fail claim about WCAG.

## 18. Projectionist MCP server (MCP)

**REQ-MCP-001** The Projectionist MCP server SHALL expose `detect_shots`, `detect_speech`, `extract_frames` and `read_title_cards` as tools with typed JSON input schemas.

**REQ-MCP-002** Each tool SHALL accept a local file path or a catalog id.

**REQ-MCP-003** Each tool SHALL return structured JSON.

**REQ-MCP-004** The MCP server SHALL run ffmpeg with argument arrays only (REQ-SEC-009).

**REQ-MCP-005** The MCP server SHALL treat OCR output as untrusted data (REQ-SEC-003).

**REQ-MCP-006** The server SHALL NOT call any paid cloud service unless configured with explicit environment variables.

**REQ-MCP-007** Each tool SHALL reject paths outside the configured working directory.

**REQ-MCP-008** Each tool SHALL return an error object with a code from the error taxonomy instead of throwing.

**REQ-MCP-009** The MCP server SHALL enforce a timeout per call.

**REQ-MCP-010** The MCP server SHALL mark OCR output as untrusted in tool results.

**REQ-MCP-011** The `read_title_cards` tool SHALL document which provider it uses.

---

## 19. Out of scope

- Live captioning or live audio description.
- Feature-length films.
- Automatic publishing to video platforms.
- Claiming WCAG, ADA or EAA conformance for any video or site.
- Voice cloning.
- Sign language.
- Editing the original video.
- Captions of the video's own dialogue. The pipeline does not produce them (`published/README.md`, GAP-023).
- Accounts, logout and password reset. The build has no user accounts (umbrella design section 9.1).
- A theme switch control. The studio follows the system theme preference (`prefers-color-scheme`). The theme switch recorded in the removed `ghost-narrator-ui/ui.md` (A33) is Not planned; the current theme rules are in `docs/adr/0009-visual-identity.md`.

## 20. Assumptions register

Each assumption is a default that the repository does not decide. The text that depends on it cites its id. `SPEC_AUDIT.md` maps each id to the audit rows it resolves.

Assumption A-01: REQ-SCH-011 and P4 are the count property as of 2026-11-21 (owner decision D-009, audit fix): a larger gap never lowers the number of placed cues, but the set of placed cues may change on a tie-break. Algorithm 2 (dynamic program) ships with the exact DP tie-break and the hand-written speech-span-removal regression case in `core/test/properties.test.ts`.

Assumption A-02: a visitor on a published or demo project may flag a cue (REQ-STU-011), and the flag route accepts visitor sessions for those projects only. Owner decision needed: confirm that visitors (judges and listeners) may write flag audit records on published and demo projects, or limit REQ-STU-011 to describer sessions.

Assumption A-03: in this release the describer's voice does not read title cards aloud. A read-aloud block is unavailable time only, and REQ-TIT-005 is Planned. Owner decision needed: confirm that no title-card cue ships in this release, or confirm that the describer reads card text aloud, in which case REQ-TIT-005 applies as written.

Assumption A-04: title card candidates use `blackMinMs` 1000 ms, `sampleIntervalMs` 500 ms and `lumaThreshold` 0.10 (REQ-TIT-001). These are starting values, not measurements. Owner decision needed: confirm them after the G3 title card run, or replace them with measured values.

Assumption A-05: the speech map uses a noise floor of -30 dB and a minimum silence of 500 ms (REQ-SPC-007). These are starting values, not measurements. Owner decision needed: confirm them after the first measured clip.

Assumption A-06: drafting stops after 3 consecutive `E_VISION_UNAVAILABLE` results in one run (REQ-DRF-018). Owner decision needed: confirm 3, or give another number.

Assumption A-07: a standard cue has at most 20 words (REQ-CRT-001), the upper end of the guideline "5 to 20 words". Owner decision needed: confirm 20 words.

Assumption A-08: a cue has at most two shortened drafts (REQ-CRT-007). Owner decision needed: confirm 2.

Assumption A-09: an export with no approved or extended cue is refused with `E_VALIDATION`, and no file is written (REQ-EXP-001). Owner decision needed: confirm refusal in place of a header-only file.

Assumption A-10: the default clip hard limit is 180 seconds (REQ-ING-003), the top of the REQ-PRD-007 target, because G1 measures only a 60 to 90 second clip. Owner decision needed: confirm 180 seconds, or a larger limit after G1 measures a longer clip.

Assumption A-11: the audio mix ducks the original audio by 12 dB inside each approved cue window, and extended cues are not mixed (REQ-EXP-006). Owner decision needed: confirm the 12 dB duck and that extended cues stay out of the mix.

Assumption A-12: the allowed voices are the ids in `POLLY_VOICE_IDS` (names only in `.env.example`), and the speaking rate is a multiplier from 0.5 to 2.0 with default 1.0 (REQ-STU-012). Owner decision needed: confirm the voice list source and the rate range.

Assumption A-13: a cast name may use letters, digits, spaces, apostrophes, periods and hyphens, and no control characters (REQ-STU-020). Owner decision needed: confirm this character set.

Assumption A-14: the bounds in booth-studio design section 6.2 are starting values to be measured (REQ-SEC-005). Owner decision needed: confirm the bounds table.

Assumption A-15: the daily generation cap defaults to 20 generations per UTC day, and the count resets at 00:00 UTC (REQ-SEC-007). Owner decision needed: confirm 20 and the UTC day.

Assumption A-16: presigned upload and audio URLs expire after 300 seconds (REQ-SEC-006). Owner decision needed: confirm 300 seconds.

Assumption A-17: frames, keyframes, the description cache and worker run artifacts are kept 30 days by the S3 lifecycle rules (`EXPIRING_PREFIXES` in `infra/src/stacks/storage-stack.ts`). The source video, exports and rendered cue audio last for the life of the project and are removed only by project delete (REQ-SEC-010): the audio route never renders and cannot serve a deleted object (booth-studio design section 6.1), and a reviewed project must stay listenable and exportable. Cues and audit records last until the owner deletes the project. Published and demo projects are kept. Owner decision needed: confirm these periods, and decide D-010.

Assumption A-18: in demo mode the judge removes or resizes one speech span with the speech editor (REQ-SPC-005). The scheduler re-runs in the browser and nothing is saved (REQ-DEM-003). Owner decision needed: confirm this control, or name another one.

Assumption A-19: cue text is flagged (REQ-SEC-023) when it contains any of these phrases, compared case-insensitively: "ignore previous", "ignore all", "system prompt", "approve all", "reject all", "api key", "access key", "http://" and "https://". Owner decision needed: confirm the list.

Assumption A-20: each write route accepts at most 30 requests per minute per session (REQ-SEC-024). Owner decision needed: confirm 30.

Assumption A-21: a visitor session lasts 30 days (REQ-SEC-025). Owner decision needed: confirm 30 days.

Assumption A-22: a transition idempotency key expires after 24 hours (umbrella design section 5). Owner decision needed: confirm 24 hours.

Assumption A-23 (resolved 2026-11-15): each fact in section 0.2 needed its source fetched and its retrieval date recorded. All five were fetched on 2026-11-15 and relabeled Verified. Owner decision needed: fetch them again shortly before the submission.

Assumption A-24: the judging end time of 1:00 PM PT in `docs/RUNBOOK.md` is not sourced. Owner decision needed: confirm the time and its source, or keep only the date in REQ-CST-006.

Assumption A-25: ADR 0013 is Accepted (see `docs/adr/0013-defer-tailwind-shadcn-base-ui.md`), so the web app uses plain CSS with `--gn-*` tokens and no Tailwind, shadcn/ui or `@base-ui/react`. No further owner decision is needed unless a later ADR reverses it.

Assumption A-26: the CI files `ci.yml` and `dependabot.yml` may stay tracked on `main` (GAP-036). Owner decision needed: confirm that rule, then align `IMPLEMENTATION_PROMPT.md`, `CONTRIBUTING.md` and `IMPLEMENT.md` with it.

Assumption A-27: the optional MCP inputs default to `maxWidth` 640, with maximum 1920, and `times` and `shotIds` hold at most 50 entries (projectionist-mcp requirements section 3). Owner decision needed: confirm these values.

Assumption A-28: the timeouts in umbrella design section 10.1 are provisional until G1 measures them. Owner decision needed: confirm them after the G1 run.

Assumption A-29: the ffmpeg wrappers and the OCR adapter move to a shared package in PM-T01, so the MCP server does not import from `apps/booth`. Owner decision needed: confirm that shared package before PM-T06 starts.

Assumption A-30: this revision does not extend `scripts/check-specs.mjs`, which checks GAP ids, ADR number uniqueness, split parents and endpoint tables only partly. Owner decision needed: schedule the checker extension as a later change.

Assumption A-31: the scene detection threshold is 0.25 (REQ-SHT-001). Owner decision needed: confirm the value 0.25 after the G1 measurement, or give another value.

Assumption A-32: the shot merge window is 1000 ms (REQ-SHT-002). Owner decision needed: confirm 1000 ms after the G1 measurement.

Assumption A-33: the title card reading rate is 160 words per minute (REQ-TIT-004). Owner decision needed: confirm 160 words per minute, or give another rate.

Assumption A-34: the placement margin is 250 ms on each side of a cue (REQ-SCH-003). Owner decision needed: confirm 250 ms.

Assumption A-35: the placement tolerance is 2000 ms before or after the anchor (REQ-SCH-005). Owner decision needed: confirm 2000 ms.

Assumption A-36: the pause maximum is 8000 ms per pause and 60000 ms per project (REQ-SCH-009). Owner decision needed: confirm both values.

Assumption A-37: the default maximum upload size is 500 MB (REQ-ING-003). Owner decision needed: confirm 500 MB against the presigned upload size limit (REQ-SEC-006).

Assumption A-38: a cast list holds at most 20 names of at most 60 characters (REQ-STU-020). Owner decision needed: confirm 20 names and 60 characters.
