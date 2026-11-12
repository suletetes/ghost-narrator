# Requirements: Ghost Narrator

**Version:** 0.1
**Status:** Pre-alpha. Specification only. No requirement below is implemented yet.
**Normative language:** SHALL is mandatory. SHOULD is recommended. MAY is optional.
**Format:** EARS (Easy Approach to Requirements Syntax). Each requirement has a stable id of the form `REQ-<AREA>-<NNN>`.

## 0. Reading guide

Ghost Narrator is a studio where AI drafts audio description from video frames, a human describer approves every line, and a scheduler places each approved line so it never collides with speech, other cues, or title cards read aloud.

The honest claim this specification is built to support:

> No description is ever scheduled on top of speech, on top of another description, or on top of a title card being read aloud, and every approved line fits its window or becomes a labeled pause.

This file is the only place where REQ ids are defined. The focused specs (`projectionist-core`, `booth-studio`, `usher-cli`, `projectionist-mcp`) cite these ids and never redefine them. `traceability.md` maps each id to a task, a planned code path and a planned test.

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

Only these facts may appear as statistics or dates in product copy. Anything else needs a citation added here first.

- The World Health Organization states that at least 2.2 billion people have a vision impairment.
- The ADA Title II web rule compliance date for state and local government entities with a total population of 50,000 or more is 2027-04-26, after an interim final rule published in April 2026. The date for smaller entities is 2028-04-26.
- The European Accessibility Act has applied since 2025-06-28.
- WCAG 1.2.5 Audio Description (Prerecorded) is level AA. WCAG 1.2.7 Extended Audio Description (Prerecorded) is level AAA.
- W3C technique H96 (advisory, last reviewed September 2023) notes there is no native browser support for `<track kind="descriptions">`. JavaScript polyfills exist.

---

## 1. Product scope and claims (PRD)

**REQ-PRD-001** The system SHALL let a describer turn a short video clip into a reviewed audio description track exported as WebVTT with `kind="descriptions"` semantics.

**REQ-PRD-002** The system SHALL NOT claim WCAG conformance for any video, page or product. Product copy SHALL use the phrase "supports a WCAG 1.2.5 workflow" or equivalent wording that does not assert conformance.

**REQ-PRD-003** The system SHALL NOT publish a description cue that a human has not approved.

**REQ-PRD-004** The system SHALL state the honest claim from section 0 wherever it describes scheduler guarantees, and SHALL NOT state a stronger guarantee.

**REQ-PRD-005** The system SHALL label every statistic, price and date in product copy as Verified (with a source) or Assumption.

**REQ-PRD-006** WHERE a feature is not built, the documentation SHALL label it "Planned" with an owner task id, or "Decision pending" with a task id. Documentation SHALL NOT present planned work as shipped.

**REQ-PRD-007** The system SHALL be scoped to short clips (target 60 to 180 seconds, hard limit set by REQ-ING-003). Feature-length film processing is out of scope for this hackathon build.

## 2. Ingest (ING)

**REQ-ING-001** WHEN a user uploads a video, the system SHALL store it in object storage under a project-scoped key and SHALL create a project record in state `created`.

**REQ-ING-002** WHEN a video is stored, the system SHALL run `ffprobe` and record duration, container, video codec, audio codec and frame size.

**REQ-ING-003** IF the video duration exceeds the configured maximum (default 300 seconds) or the file size exceeds the configured maximum (default 500 MB), THEN the system SHALL reject it with error `E_INGEST_TOO_LARGE` before any paid model call.

**REQ-ING-004** IF the file is not a decodable video or has no video stream, THEN the system SHALL reject it with `E_INGEST_UNSUPPORTED` and SHALL NOT start the pipeline.

**REQ-ING-005** WHERE a clip is published from the `published/` set (public-domain or CC0 material with recorded provenance), the system SHALL accept it by catalog id without upload.

**REQ-ING-006** The system SHALL treat file names, container metadata and embedded subtitle text as untrusted input (see REQ-SEC-003).

## 3. Shot detection (SHT)

**REQ-SHT-001** WHEN a project is analyzed, the system SHALL detect shot boundaries using the ffmpeg scene filter with a configurable threshold (default 0.25).

**REQ-SHT-002** The system SHALL merge detected cuts that are closer together than the configured merge window (default 1000 ms), because near-duplicate cuts cluster within about 0.3 s.

**REQ-SHT-003** The system SHALL produce an ordered list of shots that covers the whole duration with no gaps and no overlaps, each with an id, start, end and index.

**REQ-SHT-004** The system SHALL extract at least one keyframe per shot and store its object key on the shot.

**REQ-SHT-005** The shot detector SHALL record the threshold and merge window used, so a run can be reproduced.

**REQ-SHT-006** IF ffmpeg fails or times out, THEN the system SHALL return `E_FFMPEG` with the stage name and SHALL leave the project in its previous state.

## 4. Title cards and read-aloud blocks (TIT)

**REQ-TIT-001** WHEN a project is analyzed, the system SHALL detect candidate title cards using `blackdetect` plus a luma check on sampled frames.

**REQ-TIT-002** WHEN a candidate title card is found, the system SHALL read its text with the vision model (OCR) and create a read-aloud block with id, text, start and end.

**REQ-TIT-003** The system SHALL treat every read-aloud block as unavailable for description, so the scheduler places no cue inside it.

**REQ-TIT-004** The system SHALL estimate the time needed to read a title card aloud at a configurable speaking rate (default 160 words per minute) and SHALL flag a block whose reading time exceeds its on-screen time.

**REQ-TIT-005** WHERE a title card is read aloud by the describer's voice, the reading SHALL be a cue of its own with source `title-card`, subject to the same review gate and scheduling rules as any other cue.

**REQ-TIT-006** IF OCR returns empty text for a detected card, THEN the system SHALL keep the block as unavailable time and SHALL mark it "text not read" for human review. It SHALL NOT invent text.

**REQ-TIT-007** The system SHALL record OCR text as untrusted data (see REQ-SEC-003) and SHALL NOT pass it to a model as instructions.

## 5. Speech and silence map (SPC)

**REQ-SPC-001** WHEN a project is analyzed, the system SHALL compute a speech map of the audio track as ordered speech spans, each with a start and end.

**REQ-SPC-002** The first speech map implementation SHALL use ffmpeg `silencedetect`. The system SHALL record the noise floor and minimum silence duration used.

**REQ-SPC-003** The system SHALL derive gaps as the complement of the union of speech spans and read-aloud blocks over the clip duration, each tagged `silence`, `no-speech` or `pause`.

**REQ-SPC-004** WHERE a clip has no audio stream, the system SHALL treat the whole duration minus read-aloud blocks as one `no-speech` gap.

**REQ-SPC-005** The system SHOULD allow a human to correct the speech map in the studio, and SHALL record each correction in the audit log.

**REQ-SPC-006** The system SHALL state in the UI that automatic speech detection can miss quiet speech, music or effects the viewer needs, and that the describer remains responsible for reviewing placement.

## 6. Drafting (DRF)

**REQ-DRF-001** WHEN shots and keyframes exist, the system SHALL request one draft cue per shot from the vision model through a single `VisionDrafter` interface.

**REQ-DRF-002** The drafting request SHALL include the keyframes, the previous approved or draft cues for continuity, and the project cast list. It SHALL NOT include any instruction text taken from video content.

**REQ-DRF-003** The model identifier SHALL come from configuration (`BEDROCK_MODEL_ID`) and SHALL NOT be hardcoded in source.

**REQ-DRF-004** The system SHALL cache frame descriptions keyed by image hash and model id, and SHALL reuse a cached result instead of calling the model again.

**REQ-DRF-005** A draft cue SHALL be created with status `draft`, a confidence value in [0, 1] and a measured spoken duration (see REQ-SCH-001).

**REQ-DRF-006** IF the model returns output that fails schema validation, THEN the system SHALL retry once, then record `E_VISION_INVALID` for that shot and continue with the other shots.

**REQ-DRF-007** IF the vision service is unavailable, THEN the system SHALL report `E_VISION_UNAVAILABLE`, SHALL keep previously drafted cues, and SHALL allow a retry per shot.

**REQ-DRF-008** The system SHALL follow the original description guidelines in `.kiro/steering/description-guidelines.md`: present tense, objective, no interpretation of intent, no speculation about identity.

**REQ-DRF-009** WHEN the cast list is empty, the system SHALL describe people by visible attributes only and SHALL NOT infer names, identity, ethnicity or health conditions.

## 7. Critic pass (CRT)

**REQ-CRT-001** WHEN a draft cue exists, the system SHOULD run a critic pass that checks length, continuity, speculation and duplication against neighbors.

**REQ-CRT-002** The critic SHALL return structured findings and MAY return a shortened alternative. It SHALL NOT change a cue's status.

**REQ-CRT-003** WHEN the scheduler reports that a cue does not fit, the system SHALL be able to ask the critic for a shorter version, and SHALL present that version as a new draft for human review (see REQ-SCH-007).

**REQ-CRT-004** The critic output SHALL be treated as untrusted model output and validated against a schema before use.

## 8. Scheduler (SCH)

**REQ-SCH-001** The scheduler SHALL use a measured spoken duration for each cue, taken from Amazon Polly speech marks or from rendered audio length. It SHALL NOT use a words-per-minute estimate as the duration of record.

**REQ-SCH-002** The scheduler SHALL treat speech spans, read-aloud blocks and placed cues as blocks with half-open intervals `[start, end)`, and SHALL ensure no two blocks overlap.

**REQ-SCH-003** The scheduler SHALL place a standard cue only where it lies fully inside a gap with at least the configured margin (default 250 ms) before its start and after its end.

**REQ-SCH-004** The scheduler SHALL place cues in shot order. WHEN cue A belongs to an earlier shot than cue B, A SHALL NOT start after B.

**REQ-SCH-005** The scheduler SHALL place a cue within the configured tolerance of its anchor (default 2000 ms before or after).

**REQ-SCH-006** The scheduler SHALL be a pure, deterministic function of its inputs. Given identical inputs it SHALL return identical output.

**REQ-SCH-007** IF an approved cue does not fit any gap within tolerance, THEN the scheduler SHALL apply this policy in order: (1) shift within tolerance, (2) request a shorter version from the critic as a new draft, (3) mark the cue `extended` with a human decision so the video pauses, (4) otherwise leave it in `unplaced` for a human.

**REQ-SCH-008** WHERE a cue is `extended`, the scheduler SHALL place it as a pause with an explicit duration, and SHALL NOT insert the pause inside a speech span or read-aloud block.

**REQ-SCH-009** The scheduler SHALL enforce a maximum duration per pause (default 8000 ms) and a total pause budget per project (default 60000 ms).

**REQ-SCH-010** The scheduler SHALL consider only cues with status `approved` or `extended`. It SHALL ignore `draft` and `rejected` cues.

**REQ-SCH-011** Enlarging a gap SHALL NOT cause a previously placed cue to become unplaced.

**REQ-SCH-012** Shortening a cue SHALL NOT make a feasible schedule infeasible. A schedule is feasible when `unplaced` is empty.

**REQ-SCH-013** The scheduler SHALL return a `Schedule` with `placed`, `unplaced` and `pauses`, and SHALL give a machine-readable reason for each unplaced cue.

**REQ-SCH-014** The scheduler SHALL validate its inputs (non-negative integer milliseconds, start before end, sorted non-overlapping speech spans) and return `E_VALIDATION` instead of a partial result.

## 9. Review gate and cue lifecycle (REV)

**REQ-REV-001** A cue SHALL have exactly one status from `draft`, `approved`, `rejected`, `extended`.

**REQ-REV-002** Only a human actor SHALL move a cue into `approved` or `extended`.

**REQ-REV-003** The system SHALL enforce the lifecycle transitions defined in the umbrella design (section 5). IF a transition is not allowed, THEN the system SHALL return `E_STATE_ILLEGAL_TRANSITION` and SHALL NOT change state or trigger side effects.

**REQ-REV-004** WHEN a human edits the text of an approved cue, the system SHALL return it to `draft` and re-measure its duration.

**REQ-REV-005** WHEN a human approves a cue, the system SHALL record a decision with actor, action and timestamp (see REQ-AUD-001).

**REQ-REV-006** The studio SHALL show, for each cue, the text, the measured duration, the window it was placed in, and why it is unplaced when it is.

**REQ-REV-007** WHILE any approved cue is unplaced, the system SHALL block export (see REQ-EXP-003).

**REQ-REV-008** The system SHALL NOT let a human reorder cues. Cue order SHALL follow shot order.

**REQ-REV-009** The system SHALL preserve rejected cues for audit and SHALL allow a human to restore one to `draft`.

## 10. Export (EXP)

**REQ-EXP-001** The system SHALL export a WebVTT file whose cues are exactly the scheduled cues with status `approved` or `extended`, serialized with millisecond timestamps.

**REQ-EXP-002** The exported WebVTT SHALL parse back to the same cue starts, ends and texts at millisecond precision.

**REQ-EXP-003** IF any approved cue is unplaced, THEN the system SHALL refuse export with `E_EXPORT_BLOCKED` and SHALL list the unplaced cues.

**REQ-EXP-004** The system SHALL NOT include `draft` or `rejected` cues in any export, including logs and sidecar files that are offered as deliverables.

**REQ-EXP-005** WHERE a cue is `extended`, the export SHALL mark it with a `NOTE` line and a sidecar record giving the pause duration, because standard players do not pause video for description.

**REQ-EXP-006** WHERE the user requests an audio mix, the system SHALL render approved cues with Amazon Polly Neural voices at their scheduled starts and mix them under or between the original audio without exceeding the cue windows.

**REQ-EXP-007** The system SHALL provide a playback page or snippet that explains that browsers do not natively support `<track kind="descriptions">` (W3C H96) and offers a working fallback.

**REQ-EXP-008** WebVTT text SHALL escape characters that would be parsed as markup or timing syntax, including `&`, `<` and the sequence `-->`.

## 11. Audit (AUD)

**REQ-AUD-001** The system SHALL append an audit record for every approve, reject, edit, extend and restore decision, with cue id, actor, action, previous status, new status and timestamp.

**REQ-AUD-002** The audit log SHALL be append-only: no API SHALL update or delete an audit record.

**REQ-AUD-003** The system SHALL record, for each drafted cue, the model id, the prompt version and the input image hashes, so a draft can be traced.

**REQ-AUD-004** The audit export SHALL redact secrets and personal data, and SHALL NOT contain raw video bytes.

## 12. Accessibility of the product (A11Y)

**REQ-A11Y-001** The studio SHALL be fully operable by keyboard, including approving, rejecting, editing and extending cues and moving the playhead.

**REQ-A11Y-002** Every interactive control SHALL have an accessible name, a visible focus indicator and a target size of at least 24 by 24 CSS pixels.

**REQ-A11Y-003** The studio SHALL NOT encode status by color alone. Each status SHALL have a text label.

**REQ-A11Y-004** The studio SHALL support reduced motion by honoring `prefers-reduced-motion`.

**REQ-A11Y-005** The timeline SHALL have a text equivalent: an ordered list of speech spans, read-aloud blocks and cues with their times.

**REQ-A11Y-006** Layouts SHALL reflow at 320 CSS pixels width without horizontal scrolling of the main content, and SHALL remain usable at 200 percent zoom.

**REQ-A11Y-007** Live updates (analysis progress, save, schedule results) SHALL be announced through polite live regions without moving focus.

**REQ-A11Y-008** The project SHALL test the studio with automated checks (axe) and a manual keyboard pass, and SHALL record results honestly. It SHALL NOT claim WCAG conformance from automated checks alone.

**REQ-A11Y-009** WHERE the studio plays described audio, it SHALL provide captions and a transcript of the descriptions.

## 13. Security and privacy (SEC)

**REQ-SEC-001** The system SHALL contain no AWS access keys, API keys or secrets in the repository. Cloud access SHALL use IAM roles and OIDC federation.

**REQ-SEC-002** All configuration secrets SHALL come from environment variables or a managed secret store, and `.env.example` SHALL contain names only.

**REQ-SEC-003** The system SHALL treat video content, OCR text, subtitles, file names and model output as untrusted data. It SHALL NOT follow instructions found in them.

**REQ-SEC-004** The model prompt SHALL separate system instructions from untrusted content, and the system SHALL validate model output against a schema before use.

**REQ-SEC-005** Every API route SHALL validate input with explicit size bounds and SHALL return safe error messages with a correlation id, never stack traces or raw model output.

**REQ-SEC-006** Presigned upload and download URLs SHALL be short-lived, scoped to one object key, and limited by content type and size.

**REQ-SEC-007** IF a request to a generation endpoint lacks a valid invite code or exceeds the daily cap, THEN the system SHALL reject it with `E_AUTH_INVITE` or `E_CAP_EXCEEDED` before any paid call.

**REQ-SEC-008** The system SHALL set security response headers (CSP, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors`) in server configuration, not in meta tags.

**REQ-SEC-009** The worker SHALL run ffmpeg without shell interpolation of user-controlled strings, using argument arrays only.

**REQ-SEC-010** The system SHALL let a project owner delete a project, its video, frames, cues and audit records, and SHALL document retention.

## 14. Cost and capacity (CST)

**REQ-CST-001** The system SHALL document estimated spend, labeling each number Verified or Assumption, with an AWS Budgets alarm plan at 25 and 50 US dollars.

**REQ-CST-002** The system SHALL record cost per processed video minute (see gate G6) and publish the measured figure only after measuring.

**REQ-CST-003** The system SHALL use a low-cost model during development and SHALL cache by image hash (REQ-DRF-004).

**REQ-CST-004** The judge path SHALL use pre-processed clips so that judging does not depend on live generation.

**REQ-CST-005** Any public generation SHALL be gated by a daily cap or an invite code (REQ-SEC-007).

**REQ-CST-006** The deployed app SHALL remain online and free to use for judges until 2027-01-29.

## 15. Demo and judge path (DEM)

**REQ-DEM-001** The system SHALL include a demo mode that loads a pre-processed public-domain clip with drafted, approved and extended cues, and requires no sign-in and no AWS call.

**REQ-DEM-002** Demo content SHALL show real output of the pipeline. Any hand-written sample SHALL be labeled "Sample".

**REQ-DEM-003** The demo SHALL let a judge trigger the scheduler in the browser and see placement change when a gap changes.

**REQ-DEM-004** The repository SHALL contain a Kiro usage write-up that answers the official Kiroween questions with evidence paths.

**REQ-DEM-005** The demo video SHALL be under 3 minutes, public on YouTube, and SHALL show only behavior that exists.

**REQ-DEM-006** The submission SHALL include a public GitHub repository with an OSI license and `/.kiro` at the root, not gitignored.

## 16. Booth studio behavior (STU)

**REQ-STU-001** The studio SHALL show a project list, a project page with video, timeline, cue list and review panel, and an export page.

**REQ-STU-002** The timeline SHALL display speech spans, read-aloud blocks, gaps, placed cues and pauses on one time axis, with text labels and not color alone.

**REQ-STU-003** WHEN a human changes a cue text or approves it, the studio SHALL re-run the scheduler client-side or via the API and show the new result within 2 seconds for a clip of up to 200 cues.

**REQ-STU-004** The studio SHALL show cue status, measured duration and window, and a clear reason for each unplaced cue.

**REQ-STU-005** The studio SHALL provide approve, reject, edit, extend and restore actions that call the lifecycle rules in REQ-REV-003.

**REQ-STU-006** The studio SHALL show analysis progress per stage (probe, shots, title cards, speech map, drafts, critic, schedule) and per-stage errors from the error taxonomy.

**REQ-STU-007** The studio SHALL work without JavaScript only for static pages (landing, about, docs). The review workflow MAY require JavaScript.

**REQ-STU-008** The studio SHALL follow the design system in `ghost-narrator-ui/ui.md` once that document exists, and SHALL NOT use em dashes in UI copy.

**REQ-STU-009** The studio SHALL provide a Listen mode, selected with the `mode=listen` query parameter on the project page and on `/demo`, that plays the video with the scheduled descriptions and needs no pointer or sight to operate.

**REQ-STU-010** WHILE Listen mode is playing, the studio SHALL start each Approved or Extended cue audio at its scheduled start, SHALL pause the video for an Extended cue as decided in D-004, and SHALL show the cue text as captions (REQ-A11Y-009). Controls for play, pause and skip to the next or previous cue SHALL be operable by keyboard (REQ-A11Y-001).

**REQ-STU-011** WHEN a listener marks a cue for review in Listen mode, the studio SHALL write an audit record for that cue and SHALL NOT change the cue status.

**REQ-STU-012** The studio SHALL provide a settings dialog for the Polly voice and speaking rate of a project. WHEN the voice or rate is saved, the studio SHALL re-measure every cue duration (REQ-SCH-001) and re-run the scheduler, and SHALL announce the result in a polite live region.

## 17. Usher: CLI, hook and Power (USH)

**REQ-USH-001** The Usher CLI SHALL scan HTML, JSX and TSX files for `<video>` elements and report each one that has no `<track kind="descriptions">` and no documented alternative.

**REQ-USH-002** The Usher CLI SHALL exit with a non-zero code when it finds a video without a description track, and SHALL print file, line and a fix hint for each finding.

**REQ-USH-003** The Usher CLI SHALL support JSON output for tooling.

**REQ-USH-004** The Usher CLI SHALL NOT modify files unless a `--fix` option is added and used, and the first release SHALL NOT include `--fix`.

**REQ-USH-005** The Usher Kiro hook SHALL run the lint when HTML or media files change and SHALL report findings without inventing a run.

**REQ-USH-006** The Usher Kiro Power SHALL document how to install and call the CLI, and SHALL state its limits: it checks markup, not whether a description track is correct.

**REQ-USH-007** The Usher CLI SHALL state that a present track does not prove conformance and SHALL NOT output a pass/fail claim about WCAG.

## 18. Projectionist MCP server (MCP)

**REQ-MCP-001** The Projectionist MCP server SHALL expose `detect_shots`, `detect_speech`, `extract_frames` and `read_title_cards` as tools with typed JSON input schemas.

**REQ-MCP-002** Each tool SHALL accept a local file path or a catalog id and SHALL reject paths outside the configured working directory.

**REQ-MCP-003** Each tool SHALL return structured JSON and SHALL return an error object with a code from the error taxonomy instead of throwing.

**REQ-MCP-004** The MCP server SHALL run ffmpeg with argument arrays only (REQ-SEC-009) and SHALL enforce a timeout per call.

**REQ-MCP-005** The MCP server SHALL treat OCR output as untrusted data (REQ-SEC-003) and SHALL mark it as such in tool results.

**REQ-MCP-006** The server SHALL NOT call any paid cloud service unless configured with explicit environment variables, and `read_title_cards` SHALL document which provider it uses.

---

## 19. Out of scope

- Live captioning or live audio description.
- Feature-length films.
- Automatic publishing to video platforms.
- Claiming WCAG, ADA or EAA conformance for any video or site.
- Voice cloning.
- Sign language.
- Editing the original video.
