# Ghost Narrator: UI and UX design system

**Version:** 0.1
**Status:** Pre-alpha. Design only. Nothing in this file is shipped until its owner task lands.
**Owner task:** T-019 (specification). Implementation owners are the BS-T tasks in `.kiro/specs/booth-studio/tasks.md`.
**Related files:** `ghost-narrator-ui/tokens.css`, `ghost-narrator-ui/DESIGN.md`, `ghost-narrator-ui/UI_AUDIT_PROMPT.md`, `.kiro/steering/{accessibility,frontend,writing-style}.md`, `docs/ACCESSIBILITY.md`.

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
| Read-aloud block | A title card or on-screen text interval that the describer's voice reads, so no other cue may overlap it |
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
5. **Calm density.** Dark charcoal surfaces, warm ivory text, one lime accent, borders instead of shadows, small radius.
6. **Honest states.** Loading, empty, error and partial states exist for every data view. Missing evidence is shown as missing, never as a pass.
7. **Plain language.** Any themed word has a plain-language subtitle. No emoji. No dashes as punctuation (writing-style steering).

## 3. Tokens

The full reference is `ghost-narrator-ui/DESIGN.md`. The source is `ghost-narrator-ui/tokens.css`. Summary:

| Group | Decision |
|---|---|
| Surfaces | Five steps from `#0c0c0e` to `#2a2a32`, separated by 1px borders |
| Text | Warm ivory `#ece6d8`, secondary `#b3ad9f`, tertiary `#8a8478` on surfaces 0 to 2 only |
| Accent | Lime `#b4f03c`, primary action and focus ring only |
| Status | Draft amber, Approved green, Rejected rose, Extended blue. Each with word and icon |
| Type | Inter for text, JetBrains Mono for timecodes and error codes |
| Radius | 2px, 4px, 8px maximum |
| Focus | 2px lime ring, 2px offset |
| Motion | 100ms, 160ms, 240ms. Removed under `prefers-reduced-motion` |
| Target size | 24px minimum, 44px for primary actions |

Components use Tailwind names from the `@theme inline` block (`bg-surface-2`, `text-fg`, `text-status-draft`). No hex values in components.

## 4. Information architecture and navigation

### Routes

| Route | Name in navigation | Purpose | Spec |
|---|---|---|---|
| `/` | Home | Product statement, honest claim, status, sourced facts | AC-LAND-1, AC-LAND-2 |
| `/about` | About | Method, limits, Planned list | AC-ABOUT-1 |
| `/demo` | Demo | Pre-processed clip with real pipeline output, no sign-in | AC-DEMO-1, AC-DEMO-2 |
| `/app` | Projects | Project list, upload, demo-clip picker | AC-LIST-1, AC-LIST-2 |
| `/app/[projectId]` | Studio | Video, cue list, review panel, timeline, Listen mode | AC-STU-1 to AC-STU-6 |
| `/app/[projectId]/export` | Export | WebVTT, sidecar, optional audio mix | AC-EXP-1, AC-EXP-2 |
| `/app/[projectId]/audit` | Audit log | Append-only decision history | AC-AUD-1 |

Listen mode is a mode of the Studio and of `/demo`, selected with the `mode=listen` query parameter so it can be linked. It is not a separate route. Project settings (voice and speaking rate) open as a dialog from the Studio header. See decisions D-007 and D-008.

### Global shell

- Skip link as the first focusable element: "Skip to main content".
- Header landmark with the product name, primary navigation (Home, Demo, Projects, About) and, inside a project, a project switcher.
- `main` landmark with a single `h1`.
- A polite live region host and an assertive live region host in the layout (REQ-A11Y-007).
- Footer landmark with the status line "Pre-alpha" and the license.

### Project navigation

Inside `/app/[projectId]` a secondary nav lists Studio, Export and Audit log. The current item uses `aria-current="page"`. A breadcrumb shows Projects, then the project name. The project name is the page `h1`.

### Analysis stages

The seven stages from REQ-STU-006 appear as an ordered list with `aria-current="step"` on the running stage:

1. Probe
2. Shots
3. Title cards
4. Speech map
5. Drafts
6. Critic
7. Schedule

Each item shows its state in text: Waiting, Running, Done, Failed. A failed stage shows its error code in monospace and a plain sentence (see section 9). The list never marks a stage Done until the worker reports it.

## 5. Component library

Components are one per file, typed, with no `any` (frontend steering). Primitives come from shadcn/ui on `@base-ui/react`.

### Button

| Variant | Use | Look |
|---|---|---|
| Primary | One per view: Approve cue, Export WebVTT, Start analysis | Lime fill, `--gn-on-accent` text, 44px high |
| Secondary | Edit, Extend, Restore, Preview | Surface 3, 1px strong border |
| Destructive | Reject, Delete project | Rose text, rose border, never filled |
| Ghost | Toolbar, Close | No border until hover |

States: default, hover, focus-visible, active, disabled, loading. A disabled button keeps its label and has an adjacent text reason, linked with `aria-describedby`. A loading button keeps its label and adds "in progress" text, and sets `aria-busy`. Minimum target 24px, primary 44px.

### Status badge

Word, icon, tint. Words are exactly Draft, Approved, Rejected, Extended. Result badges are exactly Placed, Unplaced. The badge is a `span` with text, not an image, and its icon is `aria-hidden`.

### Cue row

The unit of the cue list. Shows, left to right on wide screens and stacked on narrow ones:

1. Index (shot order, read-only) and shot id.
2. Cue text, up to three lines, "Show more" for longer text.
3. Status badge and result badge.
4. Measured duration (for example `3.2 s`) and placement window (`00:12.400 to 00:15.600`) in monospace.
5. For Unplaced, the reason sentence (see section 9).
6. Confidence for Draft cues, as text ("Confidence 0.82").

The row is a `li` in an ordered list. Selecting a row (Enter or click) opens the review panel. Cues cannot be reordered, so there are no drag handles (REQ-REV-008).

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
| Extended | Revert to standard, Edit (returns to Draft) |
| Rejected | Restore to draft |

The human approval state is always visible: the panel header shows the status badge and, for Approved and Extended, "Approved by you at 14:32" (actor and time from the decision record).

### Timeline (secondary, read-only)

A single time axis with four lanes: Speech, Read-aloud block, Cue, Pause. Each block has a text label on hover and focus, and a pattern per lane (see DESIGN.md). Gaps appear as outlined empty spans labeled Gap on focus. Blocks are focusable in time order. Arrow keys move between blocks, Enter selects the matching cue in the list, `[` and `]` nudge the playhead by 100 ms, Shift multiplies by 10. The timeline never changes data. It is lazy loaded.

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

File input with a visible label, accepted types, and the limits stated before choosing a file: maximum duration and size from configuration (default 300 seconds and 500 MB) (REQ-ING-003). Rejections show the code (`E_INGEST_TOO_LARGE` or `E_INGEST_UNSUPPORTED`) and a plain message (REQ-ING-004). File names are displayed as text, escaped, never interpreted (REQ-ING-006).

### Demo-clip picker

A radio group of published clips from the `published/` catalog, each with title, duration, license and provenance link (REQ-ING-005). Choosing one creates a project by catalog id without upload. In `/demo` the picker is hidden if only one clip exists.

### Export panel

Lists the deliverables: WebVTT, sidecar JSON for Extended cues, optional audio mix. Shows counts. The export button is disabled while any approved cue is Unplaced, with the reason as text and a list of the Unplaced cues (REQ-EXP-003). The playback explainer states the H96 limit and offers the fallback (REQ-EXP-007).

### Settings dialog

Voice (Polly Neural voices available to the project) and speaking rate. Changing either re-measures every cue and re-runs the scheduler, so the dialog says so before saving. Focus is trapped and returns to the opener on close.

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

1. The stage list shows seven stages and their state.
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

1. The summary links to the first Unplaced cue. The row shows the reason: `no-gap` (no gap is long enough), `outside-tolerance` (the nearest gap is too far from the shot), `order-conflict` (placing it would break shot order), `pause-budget` (the pause is longer than allowed).
2. Offered options, in the scheduler's order (REQ-SCH-007): shift is already tried, "Ask for a shorter version" creates a new Draft, "Extend" marks the cue as a pause, or edit the text.
3. After the change, the schedule re-runs. The result is announced.

### Flow 5: Listen mode (hero interaction)

Purpose: judge the track by ear, with eyes closed, the way a blind viewer would.

1. Choose "Listen" in the Studio header or open `?mode=listen`. The layout reduces to the player, a large Play/Pause button, the current cue as large text, a transcript, and "Exit Listen mode".
2. Playback uses the scheduled starts. Placed cues play their Polly audio at their start. Extended cues pause the video, play the cue, then resume (design section 8).
3. Only Approved and Extended cues are heard. Draft and Rejected cues are never played in Listen mode.
4. Keyboard: Space plays and pauses, `J` and `L` skip 5 seconds, `K` pauses, `,` and `.` jump to the previous or next cue, `N` opens a note on the current cue, Escape exits.
5. The current cue text is mirrored in a polite region only when the user has turned on "Announce cues as text". By default the audio is the output, so the region stays silent and does not compete with the user's screen reader.
6. A "Mark for review" action (button and `M`) flags the current cue for a second look. The flag is an audit record, not a status change.

Backend: reads cues and schedule. Audio comes from `GET` presigned URLs for per-cue Polly audio (REQ-EXP-006). No write except the optional flag. Owner: BS-T09 and BS-T11. Listen mode is a UI proposal that needs its own REQ ids (see D-007).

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

Route: `/demo`. No sign-in, no AWS call (REQ-DEM-001). Shows real pipeline output for a published clip. Changing a gap re-runs the scheduler in the browser and the change is announced (REQ-DEM-003). Hand-written sample content carries the label "Sample" (REQ-DEM-002).

### Flow 9: Delete a project

From the Projects list or the Studio header: "Delete project". The dialog names what is removed: video, frames, cues and audit records, and states the retention note (REQ-SEC-010). The destructive button reads "Delete project and all its data". Escape cancels, and focus returns to the opener.

## 7. Global patterns

### Forms

Visible labels above fields. Help text linked with `aria-describedby`. Errors appear under the field in text with an icon, linked by `aria-describedby`, and the first invalid field receives focus on submit. No placeholder-as-label.

### Destructive actions

Reject is reversible (Restore), so it needs no dialog. Delete project is not reversible, so it uses a dialog that names the contents. No destructive action is bound to a single key.

### Live regions

| Region | Politeness | Content |
|---|---|---|
| Status | polite | Draft arrived, cue moved, schedule result, save done, stage change |
| Alert | assertive | Errors that block the current task |

Announcements are short, state the change and its result, and never move focus.

### Idempotency and optimistic updates

Mutations carry a client idempotency key. The UI does not apply status changes optimistically, because the server runs the lifecycle and the scheduler. It shows "Saving" in the row and applies the server result.

### Offline and degraded behavior

If the network drops, a banner says so and the edit box keeps its text. Actions are disabled with a reason. `/demo` works offline after the first load only if the bundle is cached. Do not claim offline support until a task delivers it.

### Onboarding

First visit to Studio shows a dismissible panel with three lines: Drafts are machine text. You approve each cue. The scheduler never overlaps speech. It stores dismissal locally.

### Theme words and plain-language subtitles

Project names for pipeline parts (Projectionist, Usher, Booth) never appear alone in the UI. Each carries a subtitle on first use and in navigation tooltips:

| Name | Plain-language subtitle |
|---|---|
| Booth | Studio for reviewing descriptions |
| Projectionist | Scheduler library |
| Usher | Command line check for description tracks |
| Review gate | Where a person approves each line |
| Read-aloud block | Title card or text read out loud |

### Copy rules

Sentence case. Short sentences. No em dashes, no en dashes as punctuation, no emoji, no filler. Numeric ranges use "to". Error messages say what happened and what to do. Product copy labels every statistic, price and date as Verified with a source, or Assumed (REQ-PRD-005).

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
| `E_CAP_EXCEEDED` | The daily limit is reached. | Next day |
| `E_NOT_FOUND` | We could not find that project, cue or clip. | No |

| Unplaced reason | Plain sentence |
|---|---|
| `no-gap` | No gap near this shot is long enough for the cue. |
| `outside-tolerance` | The nearest gap is more than the allowed distance from the shot. |
| `order-conflict` | Placing this cue would put it after a cue from a later shot. |
| `pause-budget` | The pause would be longer than the limit for one pause or for the project. |

Messages never include stack traces, raw model output or file paths (REQ-SEC-005).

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

## 12. Frontend and backend stitch table

Each row ties a UI element to its endpoint and requirement. Status: Planned means not built. Owner is the task id from `booth-studio/tasks.md` unless noted.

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
| Stage list | `/app/[projectId]` | `GET /api/projects/[id]` (stage state) | REQ-STU-006, REQ-A11Y-007 | BS-T06 | Planned |
| Speech map banner and gap editor | `/app/[projectId]` | `PATCH /api/projects/[id]/speech` (to add) | REQ-SPC-005, REQ-SPC-006 | BS-T07 | Planned |
| Timeline and text equivalent | `/app/[projectId]` | `GET /api/projects/[id]/schedule` | REQ-STU-002, REQ-A11Y-005 | BS-T07 | Planned |
| Cue list and status filter | `/app/[projectId]` | `GET /api/projects/[id]` | REQ-STU-004, REQ-REV-006, REQ-REV-008 | BS-T08 | Planned |
| Approve, reject, edit, extend, restore | `/app/[projectId]` | `POST /api/projects/[id]/cues/[cueId]/transition` | REQ-STU-005, REQ-REV-002, REQ-REV-003, REQ-REV-004, REQ-REV-009 | BS-T08 | Planned |
| Live schedule update | `/app/[projectId]` | `POST /api/projects/[id]/schedule` and `core.schedule` in browser | REQ-STU-003, REQ-SCH-006 | BS-T09 | Planned |
| Extended cue playback | `/app/[projectId]` | none (client player) | REQ-SCH-008, REQ-EXP-005 | BS-T10 | Decision pending (D-004) |
| Listen mode | `/app/[projectId]?mode=listen`, `/demo?mode=listen` | per-cue audio presigned GET (to add) | REQ-EXP-006, REQ-A11Y-001, REQ-A11Y-009 | BS-T09, BS-T11 | Planned, needs new REQ (D-007) |
| Settings dialog (voice, rate) | `/app/[projectId]` | `PATCH /api/projects/[id]` (to add) | REQ-SCH-001 | BS-T08 | Planned, needs new REQ (D-008) |
| Export button and blocked reason | `/app/[projectId]/export` | `POST /api/projects/[id]/export` | REQ-EXP-001, REQ-EXP-003, REQ-REV-007 | BS-T11 | Planned |
| Sidecar for Extended cues | `/app/[projectId]/export` | `POST /api/projects/[id]/export` | REQ-EXP-005 | BS-T11 | Planned |
| Audio mix | `/app/[projectId]/export` | `POST /api/projects/[id]/export` (mix option) | REQ-EXP-006 | BS-T11 | Planned |
| Playback explainer (H96) | `/app/[projectId]/export` | none (static) | REQ-EXP-007 | BS-T11 | Planned |
| Audit table | `/app/[projectId]/audit` | `GET /api/projects/[id]/audit` (to add) | REQ-AUD-001, REQ-AUD-002 | BS-T12 | Planned |
| Audit export with redaction | `/app/[projectId]/audit` | `GET /api/projects/[id]/audit?format=json` (to add) | REQ-AUD-004 | BS-T12 | Planned |
| Delete project | `/app`, `/app/[projectId]` | `DELETE /api/projects/[id]` (to add) | REQ-SEC-010 | BS-T05 | Planned |
| Security headers | all | `next.config` | REQ-SEC-008 | BS-T02 | Planned |
| Error display | all | `{ error: { code, message, correlationId } }` | REQ-SEC-005 | BS-T02 | Planned |
| Design system adoption | all | none | REQ-STU-008 | BS-T01 | Planned |
| Keyboard and axe evidence | all | none | REQ-A11Y-001, REQ-A11Y-008 | BS-T14 | Planned |

Rows marked "to add" name endpoints that `booth-studio/design.md` does not list yet. They are tracked in the decision log and must be added to the design before implementation.

### HTTP status mapping

`E_VALIDATION` 400, `E_AUTH_INVITE` 401, `E_NOT_FOUND` 404, `E_STATE_ILLEGAL_TRANSITION` 409, `E_EXPORT_BLOCKED` 409, `E_CAP_EXCEEDED` 429, `E_FFMPEG`, `E_VISION_*` and `E_POLLY` 502, `E_INGEST_*` 422.

### Real-time needs

No sockets. Analysis progress uses polling of the project resource, every 2 seconds while a stage runs and stopped otherwise. Schedule results come from the same `core.schedule` function in the browser and on the server. The server result wins.

## 13. Living decision log

Append new decisions. Do not rewrite old ones. If a decision is reversed, add a new entry that says so.

### D-001: Cue list is the primary editor, timeline is read-only

The timeline is hard to operate by keyboard and hard to use with a screen reader. The cue list is an ordered list with real buttons. The timeline shows the same data and helps sighted users see overlap. Date: 2026-11-12.

### D-002: Borders, not shadows

Depth comes from stepped surfaces and 1px borders. Shadows blur edges on dark backgrounds and fail in forced colors mode. Date: 2026-11-12.

### D-003: One lime accent

Lime marks the primary action and focus. Status colors never use it, so lime always means "act here" or "focus is here". Date: 2026-11-12.

### D-004: Extended cue playback is undecided

Whether the extended-pause player ships as a snippet or only inside the studio is Decision D-004 in `booth-studio/design.md`, owner BS-T10. This document does not decide it.

### D-005: Status wording is Draft, Approved, Rejected, Extended

The words match the lifecycle in the umbrella design. "Pending" and "Accepted" are not used. Placed and Unplaced describe scheduling, not review. Date: 2026-11-12.

### D-006: Themed names carry plain subtitles

Booth, Projectionist and Usher are project names. A new user cannot tell what they do, so each has a plain subtitle (section 7). Date: 2026-11-12.

### D-007: Listen mode needs requirements

Listen mode is the hero interaction in this document, but the requirements have no REQ ids for it. Action: add REQ ids to `requirements.md` in the next spec revision, then update `traceability.md`. Until then the stitch table cites the nearest existing ids. Owner: T-019 follow-up. Date: 2026-11-12.

### D-008: Settings dialog and extra endpoints need design updates

Voice and rate settings, the audit read endpoint, project deletion, the speech correction endpoint and per-cue audio URLs are used by this UI but are not in `booth-studio/design.md`. Action: add them to the design. Owner: T-019 follow-up. Date: 2026-11-12.

### D-009: No optimistic status changes

The server owns the lifecycle and the scheduler. The UI shows "Saving" and applies the server result, so the screen never shows an Approved state that the server rejected. Date: 2026-11-12.

### D-010: Listen mode announces text only on request

The audio is the product. Mirroring every cue to a live region by default would make a screen reader talk over the description. The user can turn it on. Date: 2026-11-12.

## 14. Page and action map

### Pages

| Id | Page | Route | Status |
|---|---|---|---|
| P01 | Home | `/` | Planned (BS-T15) |
| P02 | About | `/about` | Planned (BS-T15) |
| P03 | Demo | `/demo` | Planned (BS-T13) |
| P04 | Projects | `/app` | Planned (BS-T05) |
| P05 | Studio | `/app/[projectId]` | Planned (BS-T06 to BS-T09) |
| P06 | Listen mode | `/app/[projectId]?mode=listen` | Planned (D-007) |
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
| A04 | Retry stage or shot | P05 | Stage reruns | REQ-DRF-007 |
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
| A16 | Move playhead | P05 | Playhead nudged 100 ms or 1 s | REQ-A11Y-001 |
| A17 | Open settings | P05 | Dialog opens | D-008 |
| A18 | Save voice and rate | P05 | Cues re-measured, schedule re-run | REQ-SCH-001 |
| A19 | Enter Listen mode | P05, P03 | Listen layout | D-007 |
| A20 | Play, pause, skip cue | P06 | Audio and video follow schedule | D-007 |
| A21 | Mark cue for review | P06 | Audit record only | D-007 |
| A22 | Export WebVTT | P07 | File and sidecar | REQ-EXP-001 |
| A23 | Export audio mix | P07 | Mixed audio | REQ-EXP-006 |
| A24 | View audit log | P08 | Table of decisions | REQ-AUD-001 |
| A25 | Download audit log | P08 | Redacted JSON | REQ-AUD-004 |
| A26 | Delete project | P04, P05 | All project data removed | REQ-SEC-010 |
| A27 | Enter invite code | P05 | Generation allowed | REQ-SEC-007 |
| A28 | Dismiss onboarding | P05 | Panel hidden, stored locally | none |

### Gaps against the current specs

| Gap | Where it needs to land |
|---|---|
| Listen mode has no REQ id | `requirements.md` and `traceability.md` (D-007) |
| Settings, audit read, delete, speech correction and per-cue audio endpoints are not in the design | `booth-studio/design.md` (D-008) |
| `GET /api/projects` list endpoint is implied by REQ-STU-001 but not listed | `booth-studio/design.md` |
