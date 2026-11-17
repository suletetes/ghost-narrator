# Ghost Narrator: UI and UX design system

**Version:** 0.2
**Status:** Pre-alpha. Design only. Nothing in this file is shipped until its owner task lands.
**Owner task:** T-019 (specification). Implementation owners are the BS-T tasks in `.kiro/specs/booth-studio/tasks.md`.
**Related files:** `ghost-narrator-ui/tokens.css`, `ghost-narrator-ui/DESIGN.md`, `ghost-narrator-ui/UI_AUDIT_PROMPT.md`, `ghost-narrator-ui/STITCH_PROMPT.md`, `docs/adr/0009-visual-identity.md`, `.kiro/steering/{accessibility,frontend,writing-style}.md`, `docs/ACCESSIBILITY.md`.

Terminology is fixed across the repository:

| Term | Meaning |
|---|---|
| Cue | One audio description line with a start, end and status |
| Draft | Machine-written cue. Never scheduled, never exported |
| Approved | A human approved the cue. It is scheduled as a standard cue |
| Rejected | A human rejected the cue. Kept for audit, can be restored to Draft |
| Extended | A human approved the cue as a pause in playback (WCAG 1.2.7 workflow) |
| Placed | The scheduler put the cue inside a gap |
| Unplaced | The scheduler could not place an approved cue. It carries a reason and blocks export |
| Gap | Time with no speech and no read-aloud block, where a cue may sit |
| Read-aloud block | The interval that holds one title card's on-screen text, created by OCR. It is occupied time, and no shot cue may overlap it. The describer's voice does not read it aloud in this release (Planned, Assumption A-03) (requirements section 0.3) |
| Review gate | The human decision step. No cue is published without it |

## 1. Project context

Ghost Narrator is a studio where AI drafts audio description from video frames, a human describer approves every line, and a scheduler places each approved line so it never collides with speech, other cues, or title cards read aloud. The hackathon is Kiroween 2026. The studio runs on Vercel. The pipeline runs on AWS (Bedrock, Polly, S3, Lambda, DynamoDB).

The honest claim, used wherever the UI describes scheduler guarantees (REQ-PRD-004):

> No description is ever scheduled on top of speech, on top of another description, or on top of a title card being read aloud, and every approved line fits its window or becomes a labeled pause.

The UI never claims WCAG conformance. It says the product supports a WCAG 1.2.5 workflow (REQ-PRD-002).

### Users

| User | Goal | Primary surface |
|---|---|---|
| Describer | Turn a short clip into a reviewed description track | Studio, review panel, Listen mode |
| Blind or low-vision reviewer | Check the result by ear | Listen mode, transcript |
| Judge | See real behavior in under three minutes without signing in | Demo, landing |
| Developer | Find videos with no description track in a codebase | Usher CLI output |

### Scope

Short clips, target 60 to 180 seconds (REQ-PRD-007). Feature-length film processing is out of scope.

## 2. Design philosophy

1. **The human decides.** The interface makes approval visible and deliberate. Machine text looks and reads as Draft until a person acts.
2. **Words before color.** Status, lane and result are always text, with an icon or pattern as support (REQ-A11Y-003).
3. **The cue list is the editor.** It is keyboard operable and complete. The timeline is a secondary, read-only view of the same data.
4. **Listening is the truth.** The people who depend on description hear it. Listen mode lets a describer close their eyes and judge the track as a viewer would.
5. **Calm density.** Warm near-black surfaces with a paper-white light theme, ivory text, one amber accent, hairlines instead of shadows, radius of 6px at most. The studio should feel like an editing suite, closer to a grading panel or an audio workstation than to a dashboard.
6. **Honest states.** Loading, empty, error and partial states exist for every data view. Missing evidence is shown as missing, never as a pass.
7. **Plain language.** Any themed word has a plain-language subtitle. No emoji. No dashes as punctuation (writing-style steering).

## 3. Tokens

The full reference is `ghost-narrator-ui/DESIGN.md`. The source is `ghost-narrator-ui/tokens.css`. Summary:

| Group | Decision |
|---|---|
| Themes | Dark by default, light as a first-class theme. `data-theme` or `prefers-color-scheme` |
| Surfaces | Five steps from `#121110` to `#2b2825` in dark, separated by 1px hairlines |
| Text | Ivory `#ede6d6`, secondary `#b5ad9d`, tertiary `#948c7d` on surfaces 0 to 2 only |
| Accent | Tungsten amber `#e0a458`, primary action, focus ring and playhead only |
| Meaning | Green for Approved and fits, red for Rejected, error and Unplaced, blue-grey for information |
| Type | Newsreader for display headings only, IBM Plex Sans for the interface, IBM Plex Mono with tabular numerals for timecodes and error codes |
| Radius | 2px, 4px, 6px maximum |
| Focus | 2px amber ring, 2px offset |
| Motion | 60ms to 280ms. Removed under `prefers-reduced-motion` |
| Target size | 24px minimum, 44px for primary actions |

Components use the `--gn-*` CSS variables (ADR 0013, Assumption A-25). No hex values in components.

## 4. Information architecture and navigation

### Routes

| Route | Name in navigation | Purpose | Spec |
|---|---|---|---|
| `/` | Home | Product statement, honest claim, status, sourced facts | AC-LAND-1, AC-LAND-2 |
| `/about` | About | Method, limits, Planned list | AC-ABOUT-1 |
| `/demo` | Demo | Pre-processed clip with real pipeline output, no sign-in | AC-DEMO-1, AC-DEMO-2 |
| `/app` | Projects | Project list, upload, demo-clip picker | AC-LIST-1, AC-LIST-2 |
| `/app/[projectId]` | Studio | Video, cue list, review panel, timeline, Listen mode | AC-STU-1 to AC-STU-9 |
| `/app/[projectId]/export` | Export | WebVTT, sidecar, optional audio mix | AC-EXP-1, AC-EXP-2 |
| `/app/[projectId]/audit` | Audit log | Append-only decision history | AC-AUD-1 |

### Booth route map (2026-11-12 prototype record)

The routes of the specs are `/app` and `/app/[projectId]` (decision D-016). The pages in `apps/booth/app` now are `/`, `/about`, `/demo`, `/app`, `/app/[projectId]`, `/app/[projectId]/export`, `/app/[projectId]/audit`, `/states` and `/usher`. The eight flat paths `/projects`, `/projects/new`, `/projects/new/analysis`, `/studio`, `/studio/listen`, `/studio/export`, `/studio/audit` and `/settings` answer a permanent redirect (308) to `/app` (`apps/booth/src/flat-routes.ts`, wired in `apps/booth/next.config.ts`, BS-T16). `/`, `/demo`, `/about`, `/states` and `/usher` are pages, not redirects. The table is kept as the prototype record only. The route list source is `apps/booth/src/routes.ts`, and `apps/booth/src/routes.test.ts` checks that every route has a page and that internal links point at known routes.

| Route | Stitch screens | Notes |
|---|---|---|
| `/` | S01 | Landing |
| `/projects` | S02 | Fixture list, delete dialog |
| `/projects/new` | S03 | Checks name, type and size in the browser. Upload is Planned |
| `/projects/new/analysis` | S04 | Preview of the eight stages. No pipeline runs |
| `/demo`, `/studio` | S05, S06, S07, S15 | Reject dialog with reason, edit, approve-all gate (Shift+A, Not planned, UD-015), pane tabs below 1024 px |
| `/studio/listen` | S08 | Prototype route, replaced by BS-T16. It plays cues with the browser voice, which REQ-STU-010 does not allow. Listen mode uses Polly audio (BS-T11) |
| `/studio/export` | S09 | Downloads WebVTT and sidecar JSON generated from the saved review |
| `/studio/audit` | S10 | Shows this browser's real decisions, empty until you make one |
| `/settings` | S11 | Saved in localStorage under the `gn:` prefix |
| `/states` | S12 | Reference patterns. Loading, error, not-found and the offline banner are real route states |
| `/about` | S13 | |
| `/usher` | S14 | Output specification, Planned |

The Booth shell has a command menu on Ctrl or Cmd+K (`apps/booth/app/components/shell.tsx`, `apps/booth/src/palette.ts`). UD-014 keeps the 2026-11-12 status.

Listen mode is a mode of the Studio and of `/demo`, selected with the `mode=listen` query parameter so it can be linked. It is not a separate route. Project settings (voice, speaking rate and cast list, REQ-STU-012 and REQ-STU-020) open as a dialog from the Studio header. The prototype keeps them in browser storage. BS-T17 moves them to the server. See decisions UD-007 and UD-008.

### Global shell

- Skip link as the first focusable element: "Skip to main content".
- Header landmark with the product name, primary navigation (Home, Demo, Projects, About) and, inside a project, a project switcher.
- `main` landmark with a single `h1`.
- A polite live region host and an assertive live region host in the layout (REQ-A11Y-007).
- Footer landmark with the status line "Pre-alpha" and the license.

### Project navigation

Inside `/app/[projectId]` a secondary nav lists Studio, Export and Audit log. The current item uses `aria-current="page"`. A breadcrumb shows Projects, then the project name. The project name is the page `h1`.

### Analysis stages

The eight stages from REQ-STU-006 appear as an ordered list with `aria-current="step"` on the running stage, in the order of design section 2.3. Keyframe extraction belongs to Shots, and the title card OCR belongs to Title cards:

1. Probe
2. Shots
3. Title cards
4. Speech map
5. Drafts
6. Critic
7. Measure
8. Schedule

Each item shows its state in text: Waiting, Running, Done, Failed. A failed stage shows its error code in monospace and a plain sentence (see section 9). The list never marks a stage Done until the worker reports it.

## 5. Component library

Components are one per file, typed, with no `any` (frontend steering). Primitives are hand-written (Button, Dialog) on the `--gn-*` variables (ADR 0013, Assumption A-25).

### Button

| Variant | Use | Look |
|---|---|---|
| Primary | One per view: Approve cue, Export WebVTT, Start analysis | Amber fill, `--gn-on-accent` text, 44px high |
| Secondary | Edit, Extend, Restore, Preview | Surface 3, 1px strong border |
| Destructive | Reject, Delete project | Red text, red border, never filled |
| Ghost | Toolbar, Close | No border until hover |

States: default, hover, focus-visible, active, disabled, loading. A disabled button keeps its label and has an adjacent text reason, linked with `aria-describedby`. A loading button keeps its label and adds "in progress" text, and sets `aria-busy`. Minimum target 24px, primary 44px.

### Status badge

Word, icon, tint. Words are exactly Draft, Approved, Rejected, Extended. Result badges are Placed, Unplaced, and Extended with its pause length (for example "Extended, pause 4.0 s"). The badge is a `span` with text, not an image, and its icon is `aria-hidden`.

### Cue row

The unit of the cue list. Shows, left to right on wide screens and stacked on narrow ones:

1. Index (shot order, read-only) and shot id.
2. Cue text, up to three lines, "Show more" for longer text.
3. Status badge and result badge.
4. Measured duration (for example `3.2 s`) and placement window (`00:00:12:10 to 00:00:15:05`, `HH:MM:SS:FF`) in monospace with tabular numerals.
5. For Unplaced, the reason sentence (see section 9).
6. Confidence for Draft cues, as text ("Confidence 0.82").

The row is a `li` in an ordered list. Selecting a row (Enter or click) opens the review panel. Cues cannot be reordered, so there are no reorder handles (REQ-REV-008). The timeline preview drag is a separate control (UD-017).

### Cue list

Ordered list with a heading, a filter by status (All, Draft, Approved, Rejected, Extended, Unplaced) as a radio group, and a count line announced politely when filters change. Virtualized above a few hundred rows, with a stable `aria-setsize` and `aria-posinset`.

### Review panel

Opens beside the list on wide screens and below it on narrow ones. Contents:

- Editable cue text in a labeled `textarea`, with a character and word count.
- Measured duration and placement window.
- Source frame thumbnail with meaningful alt text.
- Critic findings (length, continuity, speculation, duplication) as a list, with an optional shorter alternative offered as a new Draft (REQ-CRT-002, REQ-CRT-003).
- Provenance line: model id, prompt version (REQ-AUD-003).
- Actions allowed for the current status, as real buttons. Disallowed actions are not rendered. If none apply, a sentence says why.

| Status | Actions shown |
|---|---|
| Draft | Approve cue (primary), Reject, Save edit |
| Approved | Extend, Reject, Edit (returns to Draft) |
| Extended | Revert to standard, Edit (returns to Draft), Reject |
| Rejected | Restore to draft |

The human approval state is always visible: the panel header shows the status badge and, for Approved and Extended, "Approved by you at 14:32" (actor and time from the decision record).

### Timeline (secondary, read-only)

A single time axis with four lanes: Speech, Read-aloud block, Cue, Pause. Each block has a text label on hover and focus, and a pattern per lane (see DESIGN.md). Gaps appear as outlined empty spans labeled Gap on focus. Blocks are focusable in time order. Arrow keys move between blocks and Enter selects the matching cue in the list. Scrubbing the time ruler with the pointer, or with Left and Right while the ruler has focus (1 frame, Shift for 1 second), moves the playhead. `[` and `]` jump to the previous and next shot (section 16). The timeline never changes data. It is lazy loaded.

Placed, Extended and Unplaced cues are distinguished by icon plus text on the block and in the list, never by color alone:

| State | Icon | Text label |
|---|---|---|
| Placed | Anchor | Placed |
| Extended | Pause bars | Extended pause, with seconds |
| Unplaced | Warning triangle | Unplaced, with reason |

### Timeline text equivalent

An ordered list with one item per speech span, read-aloud block, cue and pause: type, start, end, status and reason. It is a real `ol`, available in the page order directly after the timeline, with a "Show as list" toggle that makes it visible. It is the reference for REQ-A11Y-005.

### Video player

Native `video` element with captions track. The studio plays descriptions with its own mechanism, because browsers do not natively support `<track kind="descriptions">` (W3C technique H96). The player shows the current cue as text under the video, with a transcript of descriptions (REQ-A11Y-009). No autoplay with sound.

### Schedule summary

A status region above the cue list: "12 cues. 9 Placed, 1 Extended, 2 Unplaced." and, when any approved cue is Unplaced, "Export is blocked until these are resolved" with a link to the first one. The text updates inside a polite live region after each change, without moving focus.

### Gap editor

A control to correct a speech span or add a gap (REQ-SPC-005). It sits behind the banner required by REQ-SPC-006: "Automatic speech detection can miss quiet speech, music or effects. You remain responsible for checking placement." Every correction writes an audit record.

### Stage list

See section 4. One row per stage with state text, error code and a Retry button for stages whose taxonomy entry allows retry.

### Upload panel

File input with a visible label, accepted types, and the limits stated before choosing a file: maximum duration and size from configuration (default 180 seconds and 500 MB, Assumptions A-10 and A-37) (REQ-ING-003). Rejections show the code (`E_INGEST_TOO_LARGE` or `E_INGEST_UNSUPPORTED`) and a plain message (REQ-ING-004). An optional "Cast list" field (one name per line, at most 20 names of at most 60 characters) sits below the file input and is sent with the project (REQ-STU-020). Without a cast, the drafter describes people by visible traits only (REQ-DRF-009). File names are displayed as text, escaped, never interpreted (REQ-ING-006).

### Demo-clip picker

A radio group of published clips from the `published/` catalog, each with title, duration, license and provenance link (REQ-ING-005). Choosing one creates a project by catalog id without upload. In `/demo` the picker is hidden if only one clip exists.

### Export panel

Lists the deliverables: WebVTT, sidecar JSON for Extended cues, optional audio mix. Shows counts. The export button is disabled while any approved cue is Unplaced, with the reason as text and a list of the Unplaced cues (REQ-EXP-003). The playback explainer states the H96 limit and offers the fallback (REQ-EXP-007).

### Settings dialog

Voice (Polly Neural voices available to the project), speaking rate and the cast list (REQ-STU-020). Changing the cast list affects new drafts only and does not rewrite existing cues. Changing either re-measures every cue and re-runs the scheduler, so the dialog says so before saving. Focus is trapped and returns to the opener on close.

### Audit log

Append-only table: time, actor, action, cue id, from status, to status. Sortable by time only. No edit or delete controls exist (REQ-AUD-002).

### Dialog

Traps focus, closes with Escape, returns focus to the opener, has a title and description (`aria-labelledby`, `aria-describedby`). Destructive dialogs name what will be deleted.

### Toast

One at a time, polite, 8 seconds minimum, with a close button, never the only record of an outcome. Errors do not use toasts. They appear inline and in the assertive region.

### Empty, loading, error, partial states

| State | Pattern |
|---|---|
| Empty | Heading, one sentence, one next action |
| Loading | Skeleton of the final layout, `aria-busy`, no full-screen spinner |
| Error | Error code in monospace, plain message, correlation id, Retry where allowed |
| Partial | Banner naming what is missing ("3 of 12 drafts failed: E_VISION_INVALID") with a per-item retry |

## 6. Critical user flows

Each flow lists the steps, the backend contract and the focus behavior. Endpoints are from `.kiro/specs/booth-studio/design.md`. Error shape for all routes: `{ error: { code, message, correlationId } }`.

### Flow 1: Create a project

Persona: describer. Route: `/app`.

1. Choose a demo clip, or choose a file in the upload panel.
2. The limits are visible before choice. A too large file is rejected locally and again by the server.
3. For upload: `POST /api/projects` returns a project id. `POST /api/projects/[id]/upload-url` returns a presigned PUT (short-lived, one key, size and type limits, REQ-SEC-006). The browser uploads to S3 directly.
4. Choose "Start analysis". `POST /api/projects/[id]/analyze` is gated by an invite code or the daily cap (REQ-SEC-007).
5. Focus moves to the project page `h1`. Progress is announced politely.

Failure paths: `E_INGEST_TOO_LARGE` and `E_INGEST_UNSUPPORTED` show inline on the upload panel. `E_AUTH_INVITE` shows an invite code field. `E_CAP_EXCEEDED` shows "The daily limit is reached. Try the demo or return tomorrow."

### Flow 2: Watch analysis progress

Route: `/app/[projectId]`.

1. The stage list shows eight stages and their state.
2. Each stage completion is announced politely ("Shots done, 14 shots").
3. A failed stage shows the code and keeps earlier work. `E_VISION_INVALID` for one shot does not stop other shots (REQ-DRF-006).
4. When Drafts and Schedule are Done, the cue list appears and the schedule summary is announced.

### Flow 3: Review a cue (the review gate)

1. Select a Draft cue. The review panel opens. Focus stays on the selected row, and a "Review panel" link moves focus into it.
2. Read the text, the measured duration, the window and the critic findings.
3. Choose "Approve cue". `POST /api/projects/[id]/cues/[cueId]/transition` with action `approve` and an idempotency key. The server calls `core.transition`, appends a decision and re-runs the scheduler (REQ-REV-002, REQ-REV-005, REQ-AUD-001).
4. The row now reads Approved, and Placed or Unplaced. The schedule summary updates in the polite region. Focus does not move.
5. Edit text on an Approved cue: the cue returns to Draft and is re-measured (REQ-REV-004). The panel says so before saving.

Failure: `E_STATE_ILLEGAL_TRANSITION` (409) shows "That action is not allowed for a cue that is [status]." and refreshes the row.

### Flow 4: Resolve an Unplaced cue

1. The summary links to the first Unplaced cue. The row shows the reason: `no-gap` (no gap is long enough), `outside-tolerance` (the nearest gap is too far from the shot), `order-conflict` (placing it would break shot order), `pause-max` (the pause is longer than one pause allows) or `pause-budget` (the project pause budget is used up).
2. Offered options, in the scheduler's order (REQ-SCH-007): shift is already tried, "Ask for a shorter version" creates a new Draft, "Extend" marks the cue as a pause, or edit the text.
3. After the change, the schedule re-runs. The result is announced.

### Flow 5: Listen mode (hero interaction)

Purpose: judge the track by ear, with eyes closed, the way a blind viewer would.

1. Choose "Listen" in the Studio header or open `?mode=listen`. The layout reduces to the player, a large Play/Pause button, the current cue as large text, a transcript, and "Exit Listen mode".
2. Playback uses the scheduled starts. Placed cues play their Polly audio at their start. Extended cues pause the video, play the cue, then resume (design section 8).
3. Only Approved and Extended cues are heard. Draft and Rejected cues are never played in Listen mode.
4. Keyboard: Space plays and pauses, `J` and `L` skip back and forward 5 seconds, `K` pauses, Up and Down jump to the previous or next cue, `M` mutes the original audio, Escape exits (section 16).
5. The current cue text is mirrored in a polite region only when the user has turned on "Announce cues as text". By default the audio is the output, so the region stays silent and does not compete with the user's screen reader.
6. A "Mark for review" action (button and `F`) flags the current cue for a second look. The flag is an audit record, not a status change.

Backend: reads cues and schedule. Audio comes from `GET` presigned URLs for per-cue Polly audio (REQ-STU-010). No write except the optional flag. Owner: BS-T09 and BS-T11. Listen mode is defined by REQ-STU-009 to REQ-STU-011 (see D-004).

### Flow 6: Export

1. Open `/app/[projectId]/export`.
2. If any approved cue is Unplaced, the export button is disabled and the list of Unplaced cues is shown (REQ-EXP-003).
3. Otherwise choose "Export WebVTT". `POST /api/projects/[id]/export` returns the WebVTT, and the sidecar when Extended cues exist (REQ-EXP-001, REQ-EXP-005).
4. Optional audio mix: a separate button, with a stated duration and cost note (REQ-EXP-006).
5. The page explains that browsers do not natively support description tracks (H96) and links the fallback player.

Failure: `E_EXPORT_BLOCKED` (409) lists the cues. `E_POLLY` (502) offers Retry.

### Flow 7: Review the audit log

Route: `/app/[projectId]/audit`. A table of decisions, newest first, filterable by cue id. No mutation controls. The export of the log redacts secrets and personal data (REQ-AUD-004).

### Flow 8: Demo

Route: `/demo`. No sign-in, no AWS call (REQ-DEM-001). Shows real pipeline output for a published clip. The judge removes or resizes one speech span with the speech editor (Assumption A-18). The scheduler re-runs in the browser and the change is announced, and nothing is saved (REQ-DEM-003). Hand-written sample content carries the label "Sample" (REQ-DEM-002).

### Flow 9: Delete a project

From the Projects list or the Studio header: "Delete project". The dialog names what is removed: video, frames, cues and audit records, and states the retention note (REQ-SEC-010). The audit records of the project are removed with it (REQ-AUD-002). A delete is refused while an analysis run is active (REQ-STU-024). The destructive button reads "Delete project and all its data". Escape cancels, and focus returns to the opener.

## 7. Global patterns

### Forms

Visible labels above fields. Help text linked with `aria-describedby`. Errors appear under the field in text with an icon, linked by `aria-describedby`, and the first invalid field receives focus on submit. No placeholder-as-label.

### Destructive actions

Reject is reversible (Restore to Draft), so `R` rejects at once with no dialog and shows a toast with a "Restore to Draft" button. Restore returns the cue to Draft, not to its earlier status, and the toast says so. A "Reject with reason" button in the review panel opens a dialog whose optional reason is stored as the `note` of the decision (ADR 0012). Approve has no Undo, because no transition returns an Approved cue to Draft directly; an accidental approve is fixed with Reject, then Restore to Draft, or with Edit. Delete project is not reversible, so it uses a dialog that names the contents. Delete project is never bound to a key. `R` rejects one cue because Restore undoes it, and Approve all in view always opens the review gate dialog first.

### Live regions

| Region | Politeness | Content |
|---|---|---|
| Status | polite | Draft arrived, cue moved, schedule result, save done, stage change |
| Alert | assertive | Errors that block the current task |

Announcements are short, state the change and its result, and never move focus.

### Idempotency and optimistic updates

Mutations carry a client idempotency key. The UI does not apply status changes optimistically, because the server runs the lifecycle and the scheduler. It shows "Saving" in the row and applies the server result. Text typed into the cue editor is the only local-first state (section 15.5).

### Offline and degraded behavior

If the network drops, a banner says so and the edit box keeps its text. Actions are disabled with a reason. `/demo` works offline after the first load only if the bundle is cached. Do not claim offline support until a task delivers it.

### Onboarding (Not planned)

First visit to Studio shows a dismissible panel with three lines: Drafts are machine text. You approve each cue. The scheduler never overlaps speech. It stores dismissal locally.

### Theme words and plain-language subtitles

Project names for pipeline parts (Projectionist, Usher, Booth) never appear alone in the UI. Each carries a subtitle on first use and in navigation tooltips:

| Name | Plain-language subtitle |
|---|---|
| Booth | Studio for reviewing descriptions |
| Projectionist | Scheduler library |
| Usher | Command line check for description tracks |
| Review gate | Where a person approves each line |
| Read-aloud block | Interval that holds one title card's on-screen text. Occupied time; no shot cue may overlap it |

### Copy rules

Sentence case. Short sentences. No em dashes, no en dashes as punctuation, no emoji, no filler. Numeric ranges use "to". Error messages say what happened and what to do. Product copy labels every statistic, price and date as Verified with a source, or Assumption (REQ-PRD-005).

## 8. Responsive behavior

| Width | Layout |
|---|---|
| 320 to 639 px | Single column. Order: video, schedule summary, cue list, review panel (below the list), timeline list. Timeline graphic hidden behind "Show timeline". No horizontal scroll of main content |
| 640 to 1023 px | Video above. Cue list and review panel side by side when the panel fits, otherwise stacked |
| 1024 to 1279 px | Two columns: cue list and review panel on the left, video and timeline on the right |
| 1280 px and up | Three regions: cue list, review panel, video with timeline. Content maxes at 80rem |

Rules: reflow at 320 CSS pixels (REQ-A11Y-006). Usable at 200 percent zoom. Targets 24px or larger at every size. The Listen mode layout is a single column at all widths. Text wraps, never truncates without an expand control. Timecodes in monospace may scroll inside their own container only when no other layout fits.

## 9. Error messages and unplaced reasons

| Code | Plain message | Retry |
|---|---|---|
| `E_VALIDATION` | Some input is not valid. Check the highlighted fields. | After fixing |
| `E_INGEST_TOO_LARGE` | This file is longer or larger than the limit. | No |
| `E_INGEST_UNSUPPORTED` | This file is not a video the studio can read. | No |
| `E_FFMPEG` | A video processing step failed at [stage]. Your project is unchanged. | Yes |
| `E_VISION_INVALID` | The model gave an answer the studio could not use for shot [n]. | Per shot |
| `E_VISION_UNAVAILABLE` | The drafting service is not available. Drafts you already have are kept. | Per shot |
| `E_POLLY` | Voice timing could not be measured. | Yes |
| `E_STATE_ILLEGAL_TRANSITION` | That action is not allowed for a cue in this status. | No |
| `E_EXPORT_BLOCKED` | Export is blocked because approved cues are Unplaced. | After resolving |
| `E_AUTH_INVITE` | An invite code is required for this action. | No |
| `E_CAP_EXCEEDED` | The daily limit is reached. Try the demo or return tomorrow. | Next UTC day |
| `E_NOT_FOUND` | We could not find that project, cue or clip. | No |
| `E_MEASURE_STALE` | The duration for this text is not measured yet. Measuring it again. | After re-measure |
| `E_PAUSE_DOES_NOT_FIT` | This pause would leave an extended cue unplaced. Shorten the cue or keep it approved. | No |
| `E_VERSION_CONFLICT` | This cue changed in another tab. Reload it to see the latest text. | Reload, then retry |
| `E_SESSION_EXPIRED` | Your session ended. Enter the invite code again. | Yes, after the invite code |
| `E_AUDIO_UNAVAILABLE` | Audio for this cue is not ready. Save the cue text again to render it. | Yes |
| `E_RUN_TIMEOUT` | Analysis stopped at [stage] because it ran too long. Finished stages are kept. | Yes, from the failed stage |
| `E_INTERNAL` | Something went wrong on the server. Try again. | Yes |
| `E_RATE_LIMITED` | Too many requests. Wait a minute. | Yes, after 60 seconds |

| Unplaced reason | Plain sentence |
|---|---|
| `no-gap` | No gap near this shot is long enough for the cue. |
| `outside-tolerance` | The nearest gap is more than the allowed distance from the shot. For an extended cue, no pause point lies within tolerance of the anchor (REQ-SCH-021). |
| `order-conflict` | Placing this cue would put it after a cue from a later shot. |
| `pause-max` | The pause would be longer than the limit for one pause (REQ-SCH-009). |
| `pause-budget` | The pause would exceed the project's total pause budget (REQ-SCH-009). |

Messages never include stack traces, raw model output or file paths (REQ-SEC-015).

## 10. Usher CLI output conventions

The Usher CLI is not a web surface, but it shares this document's voice.

- Text finding: `path:line:col  error  video-description-track  message`, with the hint on the next line.
- The hint mentions that browsers do not natively support `<track kind="descriptions">` and suggests a playback fallback (REQ-USH-001, REQ-USH-002).
- Exit codes: 0 clean, 1 findings of severity `error`, 2 usage or I/O error.
- `--json` prints an array of findings with `file`, `line`, `column`, `rule`, `severity` and `hint` (REQ-USH-003).
- A clean run says: "No videos without a description track or documented alternative found." followed by a note that this checks markup, not description quality (REQ-USH-007).
- Output never says compliant, conformant or passes WCAG. No color-only meaning, no emoji, no dashes as punctuation. Color is optional and off when `NO_COLOR` is set or output is not a terminal.
- The CLI never writes to scanned files (REQ-USH-004).

## 11. Accessibility checklist

Applies to every UI change. Reviewing against this list is a diagnostic aid, not a conformance statement (REQ-A11Y-008). Details live in `.kiro/steering/accessibility.md` and `docs/ACCESSIBILITY.md`.

- [ ] Skip link, landmarks, one `h1`, heading levels in order.
- [ ] Every control reachable and operable by keyboard alone, in DOM order (REQ-A11Y-001).
- [ ] Visible focus ring on every focusable element, at least 3:1.
- [ ] Every control has an accessible name and a 24 by 24 CSS pixel target (REQ-A11Y-002).
- [ ] Text contrast 4.5:1, large text and boundaries 3:1, measured from computed styles.
- [ ] Status shown as text with an icon or pattern (REQ-A11Y-003).
- [ ] Placed, Extended and Unplaced use icon plus text.
- [ ] `prefers-reduced-motion` honored (REQ-A11Y-004).
- [ ] Timeline has the text equivalent list (REQ-A11Y-005).
- [ ] Reflow at 320 CSS pixels, usable at 200 percent zoom (REQ-A11Y-006).
- [ ] Progress, save and schedule changes in a polite live region. Errors in an assertive one. Focus does not move on its own (REQ-A11Y-007).
- [ ] Forms have visible labels and `aria-describedby` errors.
- [ ] Dialogs trap focus and return it.
- [ ] Captions and a transcript of descriptions where described audio plays (REQ-A11Y-009).
- [ ] No autoplay with sound.
- [ ] Listen mode works with a screen reader running and does not double speak.
- [ ] Automated axe results and a manual keyboard pass are recorded in `evidence/` with date and scope. Screen reader passes are logged only if done.
- [ ] Copy has no em dashes and no emoji.
- [ ] Single-key shortcuts are active only inside their regions and can be turned off (section 16).
- [ ] Light and dark themes both render every state (`npm run ui:contrast` passes).

## 12. Frontend and backend stitch table

Each row ties a UI element to its endpoint and requirement. Status: Planned means not built. Owner is the task id from `booth-studio/tasks.md` unless noted. The Status column is the 2026-11-12 plan. `apps/booth` now has the nine pages and 15 API route files that these rows name, so this column does not give the current build state. `docs/KNOWN-LIMITATIONS.md` describes that state.

| UI element | Route | Endpoint | Requirement | Owner | Status |
|---|---|---|---|---|---|
| Landing claim and sourced facts | `/` | none (static) | REQ-PRD-002, REQ-PRD-004, REQ-PRD-005 | BS-T15 | Planned |
| About and Planned list | `/about` | none (static) | REQ-PRD-006 | BS-T15 | Planned |
| Demo bundle and browser scheduler | `/demo` | none (JSON bundle, `core.schedule` in browser) | REQ-DEM-001, REQ-DEM-002, REQ-DEM-003 | BS-T13 | Planned |
| Project list | `/app` | `GET /api/projects` | REQ-STU-001 | BS-T05 | Planned |
| Create project | `/app` | `POST /api/projects` | REQ-ING-001 | BS-T05 | Planned |
| Upload panel limits and errors | `/app` | `POST /api/projects/[id]/upload-url` | REQ-ING-003, REQ-ING-004, REQ-SEC-006 | BS-T05 | Planned |
| Demo-clip picker | `/app` | `POST /api/projects` with catalog id | REQ-ING-005 | BS-T05 | Planned |
| Start analysis, invite code field | `/app/[projectId]` | `POST /api/projects/[id]/analyze` | REQ-SEC-007, REQ-CST-005 | BS-T04, BS-T06 | Planned |
| Stage list | `/app/[projectId]` | `GET /api/projects/[id]/analysis` (stage state) | REQ-STU-006, REQ-A11Y-007 | BS-T06 | Planned |
| Speech map banner and gap editor | `/app/[projectId]` | `PATCH /api/projects/[id]/speech` | REQ-SPC-005, REQ-SPC-006 | BS-T09 | Planned |
| Timeline and text equivalent | `/app/[projectId]` | `GET /api/projects/[id]/schedule` | REQ-STU-002, REQ-A11Y-005 | BS-T07 | Planned |
| Cue list and status filter | `/app/[projectId]` | `GET /api/projects/[id]` | REQ-STU-004, REQ-REV-006, REQ-REV-008 | BS-T08 | Planned |
| Approve, reject, edit, extend, restore | `/app/[projectId]` | `POST /api/projects/[id]/cues/[cueId]/transition` | REQ-STU-005, REQ-REV-002, REQ-REV-003, REQ-REV-004, REQ-REV-009 | BS-T08 | Planned |
| Live schedule update | `/app/[projectId]` | `POST /api/projects/[id]/schedule` and `core.schedule` in browser | REQ-STU-003, REQ-SCH-006 | BS-T09 | Planned |
| Extended cue playback | `/app/[projectId]` | none (client player) | REQ-SCH-008, REQ-EXP-005 | BS-T10 | Decision pending (D-004) |
| Listen mode | `/app/[projectId]?mode=listen`, `/demo?mode=listen` | `GET /api/projects/[id]/cues/[cueId]/audio` | REQ-STU-009, REQ-STU-010, REQ-EXP-006, REQ-A11Y-001, REQ-A11Y-009 | BS-T09, BS-T11 | Planned |
| Settings dialog (voice, rate) | `/app/[projectId]` | `PATCH /api/projects/[id]` | REQ-STU-012, REQ-SCH-001 | BS-T08 | Planned |
| Export button and blocked reason | `/app/[projectId]/export` | `POST /api/projects/[id]/export` | REQ-EXP-001, REQ-EXP-003, REQ-REV-007 | BS-T11 | Planned |
| Sidecar for Extended cues | `/app/[projectId]/export` | `POST /api/projects/[id]/export` | REQ-EXP-005 | BS-T11 | Planned |
| Audio mix | `/app/[projectId]/export` | `POST /api/projects/[id]/export` (mix option) | REQ-EXP-006 | BS-T11 | Planned |
| Playback explainer (H96) | `/app/[projectId]/export` | none (static) | REQ-EXP-007 | BS-T11 | Planned |
| Audit table | `/app/[projectId]/audit` | `GET /api/projects/[id]/audit` | REQ-AUD-001, REQ-AUD-002 | BS-T12 | Planned |
| Audit export with redaction | `/app/[projectId]/audit` | `GET /api/projects/[id]/audit?format=json` | REQ-AUD-004 | BS-T12 | Planned |
| Delete project | `/app`, `/app/[projectId]` | `DELETE /api/projects/[id]` | REQ-SEC-010 | BS-T05 | Planned |
| Security headers | all | `next.config` | REQ-SEC-008 | BS-T02 | Planned |
| Error display | all | `{ error: { code, message, correlationId } }` | REQ-SEC-005 | BS-T02 | Planned |
| Design system adoption | all | none | REQ-STU-008 | BS-T01 | Planned |
| Keyboard and axe evidence | all | none | REQ-A11Y-001, REQ-A11Y-008 | BS-T14 | Planned |

Every endpoint in this table is listed in `booth-studio/design.md` section 6.1 (decision UD-008). The flag endpoint for Listen mode is `POST /api/projects/[id]/cues/[cueId]/flag` (REQ-STU-011).

### HTTP status mapping

The HTTP status of each code is listed once, in `booth-studio/design.md` section 6. This section does not repeat it.

### Real-time needs

No sockets. Analysis progress uses polling of the project resource, every 2 seconds while a stage runs and stopped otherwise. Schedule results come from the same `core.schedule` function in the browser and on the server. The server result wins.

## 13. Living decision log

Append new decisions. Do not rewrite old ones. If a decision is reversed, add a new entry that says so.

### UD-001: Cue list is the primary editor, timeline is read-only

The timeline is hard to operate by keyboard and hard to use with a screen reader. The cue list is an ordered list with real buttons. The timeline shows the same data and helps sighted users see overlap. Date: 2026-11-12.

### UD-002: Borders, not shadows

Depth comes from stepped surfaces and 1px borders. Shadows blur edges on dark backgrounds and fail in forced colors mode. Date: 2026-11-12.

### UD-003: One accent marks "act here"

One accent color marks the primary action and focus, so it always means "act here" or "focus is here". Superseded in color by UD-011 (lime became tungsten amber). The rule itself stands. Date: 2026-11-12.

### UD-004: Extended cue playback is undecided

Whether the extended-pause player ships as a snippet or only inside the studio is Decision D-004 in `booth-studio/design.md`, owner BS-T10. This document does not decide it.

### UD-005: Status wording is Draft, Approved, Rejected, Extended

The words match the lifecycle in the umbrella design. "Pending" and "Accepted" are not used. Placed and Unplaced describe scheduling, not review. Date: 2026-11-12.

### UD-006: Themed names carry plain subtitles

Booth, Projectionist and Usher are project names. A new user cannot tell what they do, so each has a plain subtitle (section 7). Date: 2026-11-12.

### UD-007: Listen mode has requirements

Listen mode is the hero interaction. It is now defined by REQ-STU-009, REQ-STU-010 and REQ-STU-011 in `requirements.md`, with rows in `traceability.md`. Status: closed. Date: 2026-11-12.

### UD-008: Settings dialog and extra endpoints are specified

The settings dialog is REQ-STU-012. Project list, project delete, project settings, speech correction, per-cue audio URL, cue flag and audit read endpoints are listed in `booth-studio/design.md` section 6.1. Status: closed. Date: 2026-11-12.

### UD-009: No optimistic status changes

The server owns the lifecycle and the scheduler. The UI shows "Saving" and applies the server result, so the screen never shows an Approved state that the server rejected. Date: 2026-11-12.

### UD-010: Listen mode announces text only on request

The audio is the product. Mirroring every cue to a live region by default would make a screen reader talk over the description. The user can turn it on. Date: 2026-11-12.

### UD-011: Editing-suite identity replaces the Gothic workbench

The first palette (neon lime on charcoal, Inter and JetBrains Mono, themed vocabulary) was copied in spirit from a different product and read as generated. The studio is used for hours on small text and timing, so it takes its look from editing and audio tools: warm near-black, ivory text, one tungsten amber accent, hairlines, Newsreader for display headings only, IBM Plex Sans and Plex Mono. Full reasoning is in `docs/adr/0009-visual-identity.md`. Reverses the color part of UD-003. Date: 2026-11-12.

### UD-012: Light theme is first-class

The light theme is not an inversion. It has its own accent values and passes the same contrast checks (`npm run ui:contrast`). It follows the system setting (`prefers-color-scheme`). The theme switch is Not planned (A33). Current build: the Booth sets the dark theme on load and does not follow the system setting yet. The gap is recorded in `ghost-narrator-ui/DESIGN.md`. Date: 2026-11-12.

### UD-013: Serif is display-only

Newsreader appears in the landing headline and in empty-state headings. It never appears in studio chrome, labels, buttons or cue text. Uppercase micro-labels exist in three places only: timeline lane names, audit table headers and the keyboard hint strip. Date: 2026-11-12.

### UD-014: Command palette for keyboard-first work

Ctrl or Cmd+K opens a palette that lists every command with its shortcut. It is the discoverable path to all actions, including theme, Listen mode and export. It is Planned and has no requirement of its own. It adds no capability, so the cue list stays fully operable without it. Date: 2026-11-12.

Current build: the Booth shell opens a command menu on Ctrl or Cmd+K (`apps/booth/app/components/shell.tsx`, filter in `apps/booth/src/palette.ts`). The menu lists the routes in `apps/booth/src/routes.ts` and filters them as you type. It does not list theme, Listen mode or export commands. The Planned status above and the Not planned marks in the action tables (rows A29, around line 701, and the keyboard table, around line 789) are the 2026-11-12 record.

### UD-015: Approve all in view goes through the review gate

Shift+A opens a dialog that lists the Draft cues in the current filter and asks for confirmation. On confirm, the studio sends one `approve` transition per cue as the human actor, so each cue has its own decision record (REQ-REV-002, REQ-AUD-001). There is no bulk status write. A cue whose guard fails (for example an empty text) is skipped and listed in the result. Date: 2026-11-12.

### UD-016: Inline edit has local undo and redo

Text in the cue editor keeps a local undo stack while the field is open. Saving sends the `edit` transition, which returns an Approved or Extended cue to Draft and re-measures it (REQ-REV-004). After the server confirms, a toast offers "Undo", which sends a second `edit` with the previous text. It does not rewrite history: both edits are in the audit log. Date: 2026-11-12.

### UD-017: Drag to nudge is a preview until the spec allows it

Dragging a cue inside its allowed window shows live fit feedback computed by `core.schedule` in the browser. Committing a manual start time is not a lifecycle action in `design.md` section 5 or in `DecisionAction`. So in the first release the drag is a preview, and releasing it restores the scheduled start. Making it permanent needs a requirement and a core change first. Status: open. Date: 2026-11-12.

### UD-018: Proof counter shows real runs or "not run yet"

A small counter in the footer reads the property-test run count from a recorded run in `evidence/pbt/`. If no recorded run exists the counter reads "Property tests: not run yet". It never shows a number that was not produced by a run (REQ-PRD-005). Current build: the counter is not built. The Booth footer links to `core/test/properties.test.ts` and shows no count (`apps/booth/app/layout.tsx`). Section 15.6 marks the counter Not planned. Date: 2026-11-12.

### UD-019: Skeletons only above 200 ms

A skeleton of the final layout appears only when an operation takes longer than 200 ms. Faster operations render the result directly, so the screen does not flicker. Date: 2026-11-12.

### UD-020: Onboarding is the pre-processed demo clip

A new visitor lands in a project that already holds a pre-processed public-domain clip, so the first minute is spent reviewing real cues rather than reading a tour. Date: 2026-11-12.

### UD-021: Amber carries two related meanings

The accent amber marks "act here" and the Extended state marks "this cue asks the video to pause". Both mean the viewer's or describer's attention is needed. Extended always carries the words "Extended" and the pause icon, and it is never a button fill, so the two do not collide. Date: 2026-11-12.

### UD-022: Gap editor is a form first, drag is optional

The speech span editor is a form with start and end fields in timecode, add, remove and resize, plus arrow key nudges. Pointer drag is an optional enhancement and never the only path. Source: `docs/audit-2026/04-ui-design-spec.md` section 3.2 and `04b-ui-components.md` section 15 (GAP-012). Status: Proposed. Owner confirmation needed. Date: 2026-11-12.

### UD-023: Letter shortcuts are optional accelerators

Every Listen mode and review action is also a labelled button. The letter keys can be turned off in settings. Square brackets jump to the previous or next shot, Left and Right on the ruler move one frame, and the 100 ms playhead nudge in `booth-studio/design.md` is dropped. Held keys do not repeat an action, a 400 ms lockout follows each review key, and selection never advances on its own. No screen reader pass has been run, so no claim about screen reader use is made (GAP-024, GAP-031, GAP-052). Status: Proposed. Owner confirmation needed. Date: 2026-11-12.

### UD-024: Playback pauses rather than skips a description

The client prefetches the next three cue audio URLs, refreshes an expired URL before play, and shows and announces a text error for a cue whose audio is unavailable. Playback pauses instead of skipping (GAP-025). Status: Proposed. Owner confirmation needed. Date: 2026-11-12.

### UD-025: Extended pause delivery stays open

The UI contract for an Extended cue is stated (the video pauses and the cue says so). Whether it ships as a player snippet or only in the Booth is D-004, owner BS-T10. This log does not decide it (GAP-026). Status: Open. Date: 2026-11-12.

### UD-026: Timeline blocks are not tab stops

A block of a short cue cannot meet the 24 pixel target rule on a long clip. Decision in version 0.2: the rule stays (REQ-A11Y-002), so timeline blocks keep their 24 pixel targets and tab stops, and the cue list remains the full keyboard path. The cue list is the keyboard path and the always-present text equivalent. Preview nudge is Alt plus arrows on a cue row (GAP-027). Status: Proposed. Owner confirmation needed. Date: 2026-11-12.

### UD-027: Failure, cancel and conflict states, with codes in the taxonomy

Each screen needs empty, loading, error, partial, offline and conflict states (GAP-028). The three codes are in the shared taxonomy (design section 8) with these statuses: E_VERSION_CONFLICT (409), E_SESSION_EXPIRED (401) and E_AUDIO_UNAVAILABLE (503, booth-studio design section 6). Screens show each code with the user text of section 9. Status: Proposed. Owner confirmation needed. Date: 2026-11-12.

### UD-028: This file wins over the Stitch prompts

Where `STITCH_PROMPT.md` disagrees with this file, this file is the source of truth: no typed delete confirmation, toasts of 8 seconds or more, no reject dialog, offline actions disabled with no offline claim, and Neural voices in every sample. Settings are voice and rate (REQ-STU-012) unless a later requirement adds more (GAP-029, GAP-030). The prompt files are corrected in a later commit. Status: Proposed. Owner confirmation needed. Date: 2026-11-12.

### UD-029: Endpoint inventory and owner tasks are incomplete

The endpoint table in `booth-studio/design.md` section 6.1 lists every route used here, with request and response shapes. Closed in version 0.2. The command palette, keyboard map, theme switch, onboarding panel, proof counter and rename project have no owner task (GAP-032, GAP-033). Cancel analysis is owned by REQ-STU-025 and BS-T06. Status: Open. Each needs an owner task or a Not planned mark. Owner confirmation needed. Date: 2026-11-12.

### UD-030: Proposed non-color tokens

Proposed additions, with no color change: `--gn-space-0-5` 2px, `--gn-space-20` 80px, `--gn-row-height-compact` 40px, `--gn-timeline-lane-height` 32px, `--gn-timeline-block-min` 24px, `--gn-duration-splash` 480ms, `--gn-ease-exit` (0.4, 0, 1, 1), `--gn-z-splash` 100 and `--gn-z-skip` 110. They are not in `tokens.css` yet. Adding them means editing the source file, running `npm run tokens:sync` and keeping `npm run tokens:check` green. Source: `docs/audit-2026/04-ui-design-spec.md` section 3.1. Status: Proposed. Owner confirmation needed. Date: 2026-11-12.

### UD-031: Proposed browser list

Current and previous major versions of Chrome, Edge, Firefox and Safari on desktop, Safari on iOS and Chrome on Android. Audio needs a press to start. No description start accuracy target is set. A number needs a requirement, a test method and a measurement first, so the 250 ms figure is removed in version 0.2. No browser or device test has been run, so no support claim is made (GAP-044). Status: Proposed. Owner confirmation needed. Date: 2026-11-12.

### UD-032: Time and live region rules

Times are stored in UTC and shown in local time with the zone name in the audit table. Frames are shown only when a frame rate is recorded, otherwise milliseconds. Announcements go through one polite region with one summary line per action, and errors use the assertive region (GAP-054, GAP-055). No screen reader test has been run. Status: Proposed. Owner confirmation needed. Date: 2026-11-12.

### UD-033: Visual rule wording

UD-013 and UD-021 are the wording for the serif, uppercase labels and amber. Green and red mark Approved, Rejected, errors, Placed and Unplaced, which is wider than the older sentence in `.kiro/steering/frontend.md`. The prompt files and the ADR are corrected to match in a later commit (GAP-049). Status: Proposed. Owner confirmation needed. Date: 2026-11-12.

## 14. Page and action map

### Pages

The Status column is the 2026-11-12 plan, not the build state. The routes in the Route column exist in `apps/booth/app` (section 4 lists them).

| Id | Page | Route | Status |
|---|---|---|---|
| P01 | Home | `/` | Planned (BS-T15) |
| P02 | About | `/about` | Planned (BS-T15) |
| P03 | Demo | `/demo` | Planned (BS-T13) |
| P04 | Projects | `/app` | Planned (BS-T05) |
| P05 | Studio | `/app/[projectId]` | Planned (BS-T06 to BS-T09) |
| P06 | Listen mode | `/app/[projectId]?mode=listen` | Planned (REQ-STU-009) |
| P07 | Export | `/app/[projectId]/export` | Planned (BS-T11) |
| P08 | Audit log | `/app/[projectId]/audit` | Planned (BS-T12) |
| P09 | Not found | any unknown route | Planned (BS-T01) |
| P10 | Error | route error boundary | Planned (BS-T02) |

### Actions

| Id | Action | Where | Result | Requirement |
|---|---|---|---|---|
| A01 | Choose demo clip | P04 | Project created by catalog id | REQ-ING-005 |
| A02 | Upload video | P04 | Project created, file stored | REQ-ING-001 |
| A03 | Start analysis | P05 | Stages run | REQ-STU-006 |
| A04 | Retry stage or shot | P05 | Stage reruns, or only the chosen shot (`shotIds`) | REQ-DRF-013 |
| A05 | Select cue | P05 | Review panel opens | REQ-STU-001 |
| A06 | Edit cue text | P05 | Cue is Draft, re-measured | REQ-REV-004 |
| A07 | Approve cue | P05 | Cue Approved, scheduled | REQ-REV-002 |
| A08 | Reject cue | P05 | Cue Rejected, kept for audit | REQ-REV-009 |
| A09 | Restore cue | P05 | Cue returns to Draft | REQ-REV-009 |
| A10 | Extend cue | P05 | Cue Extended, pause scheduled | REQ-SCH-008 |
| A11 | Revert to standard | P05 | Cue Approved again | REQ-REV-003 |
| A12 | Ask for shorter version | P05 | New Draft from critic | REQ-CRT-003 |
| A13 | Correct speech span | P05 | Gaps recomputed, audit record | REQ-SPC-005 |
| A14 | Filter cues by status | P05 | List filtered, count announced | REQ-STU-004 |
| A15 | Show timeline as list | P05 | Text equivalent visible | REQ-A11Y-005 |
| A16 | Move playhead | P05 | Playhead moved 1 frame or 1 s, or to the previous or next shot | REQ-A11Y-001 |
| A17 | Open settings | P05 | Dialog opens | REQ-STU-012 |
| A18 | Save voice and rate | P05 | Cues re-measured, schedule re-run | REQ-SCH-001 |
| A19 | Enter Listen mode | P05, P03 | Listen layout | REQ-STU-009 |
| A20 | Play, pause, skip cue | P06 | Audio and video follow schedule | REQ-STU-010 |
| A21 | Mark cue for review | P06 | Audit record only | REQ-STU-011 (visitors on published and demo projects: Assumption A-02) |
| A22 | Export WebVTT | P07 | File and sidecar | REQ-EXP-001 |
| A23 | Export audio mix | P07 | Mixed audio | REQ-EXP-006 |
| A24 | View audit log | P08 | Table of decisions | REQ-AUD-001 |
| A25 | Download audit log | P08 | Redacted JSON | REQ-AUD-004 |
| A26 | Delete project | P04, P05 | All project data removed | REQ-SEC-010 |
| A27 | Enter invite code | P05 | Generation allowed | REQ-SEC-007 |
| A28 | Dismiss onboarding | P05 | Panel hidden, stored locally | Not planned |
| A29 | Open command palette | all | Palette lists commands, filtered as you type | Not planned (UD-014) |
| A30 | Approve all Draft cues in view | P05 | Review gate dialog, then one approve per cue | Not planned (UD-015) |
| A31 | Undo or redo last edit | P05 | Text restored locally, then saved as a new edit | REQ-REV-004 (UD-016) |
| A32 | Mute original audio | P05, P06 | Video audio muted, descriptions keep playing | Not planned |
| A33 | Switch theme | all | Dark, light or system, stored locally | Not planned (UD-011) |

### Gaps against the current specs

UD-029 is open. The only feature without an owner task is rename project, which needs a task or a Not planned mark. Command palette (UD-014), theme switch (A33), onboarding (A28), proof counter (15.6), approve all in view (UD-015) and mute original audio (A32) are Not planned. Listen mode and settings are REQ-STU-009 to REQ-STU-012 (UD-007, UD-008), and the endpoints are in `booth-studio/design.md` section 6.1.

## 15. Interaction and engagement spec

Status: Planned. Except the route-only command menu in 15.1 (built, see UD-014), nothing here is built. Items marked "no requirement" are proposals that add no capability beyond the requirements in `booth-studio/requirements.md`. They need a requirement or an explicit decision before they are built (see UD-014 to UD-018).

### 15.1 Command palette (Ctrl or Cmd+K), Not planned

Current build: the menu on Ctrl or Cmd+K lists routes only (UD-014). The command list below is not built.

- Opens a dialog on surface 4 with a search field and a list of commands. Each row shows the command name in sentence case and its shortcut in monospace.
- Typing filters by words, not by fuzzy letters, so "approve" finds "Approve cue" and "Approve all Draft cues in view".
- Arrow keys move, Enter runs, Escape closes. Focus returns to where it was.
- Commands: approve, reject, edit, extend, restore, approve all in view, next and previous cue, next and previous shot, play and pause, Listen mode, mute original audio, filter by status, open settings, go to export, go to audit log, show keyboard map.
- Disallowed commands for the selected cue are not listed, matching the rule that disallowed actions are not rendered.
- The list is a `listbox` inside a `dialog`. The result count is announced politely.

### 15.2 A cue settling into its gap

When the scheduler returns a new placement for a cue, the cue block on the timeline moves from its old position to the new one in `--gn-duration-snap` with `--gn-ease-snap`. The cue row shows the new window and a short highlight on the changed timecode for 1 second. The same change is announced in the polite live region in words: "Cue 4 moved to 00:00:31:08, fits." Under reduced motion the block jumps, the highlight is a static outline, and the announcement is unchanged.

### 15.3 Timing handles and nudging

- Hovering or focusing a cue block on the timeline reveals two handles at its ends and a tooltip with start, end and measured duration.
- Dragging the block inside its allowed window shows live fit feedback: green with the word "Fits", amber with "Extends by 1.2 s" or red with "No room", always with icon and words (section 2 of DESIGN.md).
- In the first release the drag is a preview only (UD-017). Releasing restores the scheduled start. The cue list remains the way to change placement, by editing text, extending or asking for a shorter version.
- The keyboard equivalent of the preview is Alt+Left and Alt+Right on a focused cue block: preview 1 frame earlier or later, with the same feedback and the same words.

### 15.4 Inline edit

- `E` on a selected cue turns the cue text into a labeled `textarea` in place. The word count and a pre-check estimate sit under it. The estimate counts words at 160 words per minute (REQ-TIT-004), is labelled "Pre-check estimate, not the measured duration", and is never stored as a duration (REQ-SCH-015).
- Ctrl or Cmd+Enter saves, Escape cancels. Ctrl or Cmd+Z and Shift+Z undo and redo inside the field.
- If the cue is Approved or Extended, a line above the field says "Saving returns this cue to Draft and re-measures it." before the user commits (REQ-REV-004).
- After the server confirms, a toast reads "Cue 4 saved as Draft" with an Undo button (UD-016).

### 15.5 Optimistic UI rules

| Case | Rule |
|---|---|
| Status change (approve, reject, extend, restore) | Never optimistic. Row shows "Saving", then the server result (UD-009) |
| Text being typed | Local first. The field keeps its text if the network drops |
| Filter, selection, panel layout | Local, immediate |
| Schedule preview in the browser | Local, immediate, labeled "Preview" until the server result arrives. The server result wins |
| Failed save | Row returns to its last server state, the field keeps the typed text, an inline error with code and Retry appears |

### 15.6 Proof counter, Not planned

The footer of the Studio can show "Property tests: [N] runs, last recorded [date] (placeholder, not a real run)" only when `evidence/pbt/` holds a recorded run, and the numbers are read from that record. Otherwise it reads "Property tests: not run yet". The counter links to the evidence file. It never animates and never rounds up (UD-018).

### 15.7 Loading and waiting

- Operations under 200 ms show no skeleton (UD-019).
- Longer reads show a skeleton of the final layout with `aria-busy`.
- Analysis shows the real stage list (section 4) with measured elapsed time per stage. There is no percentage bar, because the worker reports stages, not fractions. The wording is "Stage 3 of 8, Title cards, running for 14 s".
- Upload shows bytes sent and total, which the browser knows.

### 15.8 Empty states and onboarding

- An empty project list says what a project is, offers the pre-processed demo clip as the primary action and the upload as the secondary one (UD-020).
- An empty cue list during analysis says which stage is running. An empty list after a finished analysis says that no drafts were produced and shows the stage errors.
- The first visit to the Studio shows a three-line dismissible panel (section 7). It is not a tour and it does not block the page.

### 15.9 Progress that earns attention

The schedule summary shows review progress as words and a plain bar: "7 of 12 cues reviewed. 5 are still Draft." When every cue is Approved, Extended or Rejected and none is Unplaced, the summary says "Ready to export" and the Export link becomes the primary action. This is the only celebratory moment, and it is a sentence.

### 15.10 Reduced motion equivalents

| Motion | Equivalent under reduced motion |
|---|---|
| Cue block settles into its gap | Block jumps, static outline on the changed timecode, same live announcement |
| Row highlight fade | Static background change |
| Dialog and palette open | Appear without transition |
| Playhead during playback | Moves with the video clock, which is data, not decoration |
| Toast slide | Appears in place |

## 16. Keyboard map

Single-character shortcuts apply only while focus is inside the cue list, the inspector buttons or the player region. They are inactive in text fields. A setting turns single-key shortcuts off, and the command palette reaches every command without them (WCAG 2.1.4 diagnostic).

| Key | Where | Action |
|---|---|---|
| Ctrl or Cmd+K | Everywhere | Not planned (UD-014) |
| Space | Cue list, player | Play or pause |
| `J` | Cue list, player | Back 5 seconds |
| `K` | Cue list, player | Pause |
| `L` | Cue list, player | Forward 5 seconds |
| Up, Down | Cue list | Previous or next cue |
| `[`, `]` | Cue list, player, timeline | Previous or next shot |
| `A` | Cue list | Approve the selected Draft cue, or revert an Extended cue to standard |
| `A` | Cue list | Restore the selected Rejected cue to Draft |
| `R` | Cue list | Reject the selected cue |
| `E` | Cue list | Edit the selected cue |
| `X` | Cue list | Extend the selected Approved cue |
| Shift+A | Cue list | Not planned (UD-015) |
| `M` | Studio, Listen mode | Mute or unmute the original audio |
| `F` | Listen mode | Mark the current cue for review |
| Left, Right | Time ruler | Playhead by 1 frame. Shift for 1 second |
| Alt+Left, Alt+Right | Focused cue block | Preview the cue 1 frame earlier or later |
| Enter | Timeline block | Select the matching cue in the list |
| Escape | Dialog, palette, editor, Listen mode | Close, cancel, or leave Listen mode |
| `?` | Everywhere | Show the keyboard map |

Rules: no shortcut deletes anything. Keys that change a cue show their result in the live region and as a toast with an action where an inverse exists (Restore to Draft for Reject, `edit` with the old text for an edit, Revert for Extend). Approve and Approve all have no Undo action (ADR 0012).

## 17. Sample content for design and demos

Screens, prompts and tests use one public-domain silent horror film so the content is real and nothing is lorem ipsum.

- **Film:** Nosferatu (German: Nosferatu, eine Symphonie des Grauens), 1922, directed by F. W. Murnau, screenplay by Henrik Galeen.
- **Cast used in the cast list:** Max Schreck (Count Orlok), Gustav von Wangenheim (Thomas Hutter), Greta Schröder (Ellen), Alexander Granach (Knock).
- **Public-domain status:** Unverified. A Wikipedia article is not a rights record (`published/README.md`), so the public-domain status of the print is not verified (D-011). A specific print, restoration or score can carry its own rights, so the clip used in the demo comes from a print with a stated license. Which print is Not decided.
- **Title cards:** only the film title card "Nosferatu, a symphony of horror" is used verbatim. Other title-card text is Planned and must be transcribed from the chosen print. It is never invented.
- **Cue text:** original sentences written for this project in present tense, describing what is seen. They are labeled "Sample".
- **Timecodes:** `HH:MM:SS:FF` at 24 frames per second for the sample. In the product the frame rate is the recorded average frame rate of the clip: frame = floor(milliseconds x numerator / (denominator x 1000)), using the recorded frame rate fields (REQ-STU-021). Drop-frame rates are labelled approximate (REQ-STU-022). For a variable frame rate clip the timecodes carry the word "approximate" and WebVTT times stay in milliseconds (REQ-STU-021).
- **Statuses and confidence:** Draft, Approved, Rejected, Extended, Unplaced. Confidence is a label (High, Medium, Low) next to the value, for example "High, 0.91". The values are sample data.

Sample cue list for screens (all values are sample data, not measurements):

| # | Start | End | Cue text | Status | Result |
|---|---|---|---|---|---|
| 1 | 00:00:12:10 | 00:00:15:05 | Hutter, in a high-collared coat, bends over a trunk and folds a map across his knee. | Approved | Placed |
| 2 | 00:00:21:00 | 00:00:23:12 | Knock leans over his desk and reads a letter covered in strange symbols. | Approved | Placed |
| 3 | 00:00:34:06 | 00:00:36:18 | Villagers at the inn go still as Hutter says the Count's name. | Draft | Not scheduled |
| 4 | 00:00:41:14 | 00:00:45:02 | A coach with a black team waits on the empty road. A hooded driver does not turn his head. | Extended | Extended, pause 4.0 s |
| 5 | 00:00:52:20 | 00:00:55:09 | Orlok stands in the arched doorway, very tall, hands held in front of him. | Approved | Unplaced, no-gap |
| 6 | 00:01:03:01 | 00:01:05:16 | Ellen sits up in bed, eyes open, and walks toward the balcony rail. | Rejected | Not scheduled |

State of the sample: 6 cues. 3 Approved (2 Placed, 1 Unplaced), 1 Extended, 1 Draft, 1 Rejected. Draft and Rejected cues are never scheduled. The Unplaced Approved cue blocks export.

## 18. Cue state machine as the UI sees it

This table mirrors `.kiro/specs/ghost-narrator/design.md` section 5 and the `CueStatus` and `DecisionAction` types in `core/src/index.ts`. If they change, this table changes in the same commit.

| From | Action in the UI | Key | To | Panel wording |
|---|---|---|---|---|
| Draft | Save edit | `E`, then Ctrl+Enter | Draft | Saved as Draft |
| Draft | Approve cue | `A` | Approved | Approved by you at [time] |
| Draft | Reject | `R` | Rejected | Rejected |
| Approved | Edit | `E` | Draft | Saving returns this cue to Draft |
| Approved | Extend | `X` | Extended | Extended pause of [n] s |
| Approved | Reject | `R` | Rejected | Rejected |
| Extended | Revert to standard | `A` | Approved | Approved by you at [time] |
| Extended | Edit | `E` | Draft | Saving returns this cue to Draft |
| Extended | Reject | `R` | Rejected | Rejected |
| Rejected | Restore to draft | `A` | Draft | Restored to Draft |

Every other pair is illegal and returns `E_STATE_ILLEGAL_TRANSITION`. Placed, Unplaced and Gap are scheduler results, not lifecycle states, and no UI action sets them. The system actor never produces Approved, Extended or Rejected.

## 19. Stitch screens and the Booth: known differences

The real project pages (`/app/[projectId]`, `/export`, `/audit`) follow the Stitch files in `stitch_ghostnarrator/` (S04, S05, S09, S10, S15) with `--gn-*` tokens and no Tailwind (ADR 0013). Where Stitch and a steering rule disagree, the rule wins. Differences, as of 2026-11-16:

- Studio and `/demo` are still two components (`components/studio/StudioView.tsx` and `components/demo/PrototypeStudio.tsx`). They share the layout classes, not the code. Planned: merge them behind one data interface.
- No drag handles on timeline cues. Timing is decided by the scheduler, and the speech map is edited as fields.
- The inspector shows no source frame thumbnail and no critic findings, because the API returns neither yet.
- Action buttons carry no key hints inside the button, so their accessible names stay "Approve", "Reject" and "Edit text". Single-key shortcuts exist only in `/demo`.
- No theme switch or command menu button in the studio bar. The global header keeps Ctrl K.
- The approve-all gate (S07) is not built (UD-015).
- Status chips use small icons as well as text, so color never carries meaning alone.
