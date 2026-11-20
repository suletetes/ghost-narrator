# UI design spec, part C: information architecture and screens

Part of the UI design specification. Tokens: [`04a-ui-tokens.md`](04a-ui-tokens.md). Components: [`04b-ui-components.md`](04b-ui-components.md). Gap ids refer to [`02-findings.md`](02-findings.md). The older route and page lists are in `ghost-narrator-ui/ui.md` sections 4 and 14. This part keeps their routes and adds what they lack: a settings page, a launch screen, an access screen and complete states for every screen.

**Citation note on removed files:** The `ghost-narrator-ui/ui.md` named above was removed from the repository, so that path and its section numbers are historical and not a readable source. The current source for visual identity is `docs/adr/0009-visual-identity.md` with the `--gn-*` tokens in `tokens.css` at the repository root. This document and parts `04a`, `04b` and `04d` are the current UI design spec. There is no replacement for the Stitch prompt pack `ghost-narrator-ui/STITCH_PROMPT.md`; it was removed with the `stitch_ghostnarrator/` export folder.

## 1. Information architecture

### 1.1 Principles

1. Four places, in this order of importance: the Studio (where the describer works), Listen mode (where the result is judged), Export (where the result leaves), and the Demo (where a visitor sees it all without signing in).
2. Depth is at most three levels: section, project, view. There are no nested menus.
3. The URL says where you are. Listen mode, the filter and the selected cue are in the URL (`mode=listen`, `status=draft`, `cue=4`) so a view can be linked and reloaded.
4. Every screen can be left by the keyboard, by a visible control, and by the browser back button, and the three lead to the same place.

### 1.2 Sitemap

| Level 1 | Level 2 | Level 3 |
|---|---|---|
| Home `/` | | |
| Demo `/demo` | Listen mode `/demo?mode=listen` | |
| Projects `/app` | New project (upload panel and clip picker, same page) | |
| | Project `/app/[projectId]` (Studio) | Listen mode `?mode=listen`, Project settings (dialog), Gap editor (inspector section or dialog), Review gate (dialog) |
| | Export `/app/[projectId]/export` | Audio mix (dialog) |
| | Audit log `/app/[projectId]/audit` | |
| Settings `/settings` (new) | | |
| About `/about` | | |
| Not found (any unknown route) | | |
| Error (route error boundary) | | |
| Access needed (state on any `/app` route) | | |
| Overlays on every screen | Command palette, Keyboard map | |

### 1.3 Route table

| Route | Screen id | Document title | The one h1 | Sign-in | Owner task | Status |
|---|---|---|---|---|---|---|
| (before first paint) | S00 Launch | none, the tab keeps the previous title | none, the launch screen is not a page | no | new | Planned |
| `/` | S01 Home | "Ghost Narrator" | Home headline (display) | no | BS-T15 | Planned |
| `/about` | S02 About | "About: Ghost Narrator" | "About" | BS-T15 | Planned |
| `/demo` | S03 Demo | "Demo: Ghost Narrator" | "Demo" | BS-T13 | Planned |
| `/app` | S04 Projects | "Projects: Ghost Narrator" | "Projects" | BS-T05 | Planned |
| `/app/[projectId]` | S05 Studio | "[Project name], Studio: Ghost Narrator" | Project name | BS-T06 to BS-T09 | Planned |
| `/app/[projectId]?mode=listen` | S06 Listen mode | "Listen, [Project name]: Ghost Narrator" | "Listen" | BS-T09, BS-T11 | Planned |
| `/app/[projectId]/export` | S07 Export | "Export, [Project name]: Ghost Narrator" | "Export" | BS-T11 | Planned |
| `/app/[projectId]/audit` | S08 Audit log | "Audit log, [Project name]: Ghost Narrator" | "Audit log" | BS-T12 | Planned |
| `/settings` | S09 Settings | "Settings: Ghost Narrator" | "Settings" | new, no owner yet | Planned |
| dialog in S05 | S10 Project settings | not a page | dialog title "Project settings" | per project | BS-T08 | Planned |
| any unknown route | S11 Not found | "Page not found: Ghost Narrator" | "We could not find that page" | BS-T01 | Planned |
| route error boundary | S12 Error | "Something went wrong: Ghost Narrator" | "Something went wrong" | BS-T02 | Planned |
| state on `/app` routes | S13 Access needed | keeps the page title | "An invite code is needed" or "Sign in again" | yes | BS-T04, BS-T06 | Planned |

Titles put the page first and the product last, separated by a colon. The title changes on every route change and is announced.

Status note, added 2026-11-14 (DOC-73). The Status column above is the 2026-11-12 plan and is out of date. `apps/booth/app` now has page files for `/` (`app/page.tsx`), `/about`, `/demo`, `/app`, `/app/[projectId]`, `/app/[projectId]/export` and `/app/[projectId]/audit`. It also has `/states` and `/usher`, which this table does not list, and `not-found.tsx`, `error.tsx` and `loading.tsx` files at the app root. `/settings` has no page. `apps/booth/src/flat-routes.ts` answers it with a permanent redirect to `/app`. This note does not check the rows for S00, S09, S10, S12 and S13 against the code.

The settings page `/settings`, the launch screen and the Access needed screen are additions of this spec. They have no owner task in `booth-studio/tasks.md` (GAP-033), and an owner must be assigned before they are built. The identity model behind sign-in does not exist (GAP-005, GAP-006). Everything on S13 and the Account section in S09 describes the interface that model needs, not a model.

### 1.4 Rules that remove dead ends

1. Every page renders the header with Home, Demo, Projects, About and Settings. There is no screen without a way to the other places.
2. Every error shows either a Retry or a link out (Home, Projects or the previous screen). Never only a message.
3. Every empty state has one action (04b section 20).
4. Every dialog has a Close or Cancel and closes on Escape. Dialogs do not open dialogs, except that the Review gate result can link to a cue (which closes the dialog).
5. The command palette and keyboard map open from every screen except while a dialog is open, where the shortcut is ignored and the dialog's own Close is the way out.
6. On a route change focus moves to the h1 (made programmatically focusable, not a tab stop), the title is updated and one polite announcement states the page name.
7. A full reload keeps filter, selection and mode from the URL, theme and density from the device, and unsaved cue text from local storage with a banner "Your unsaved edit to cue 4 was kept. Restore it or discard it." with the two buttons.
8. Back from Listen mode returns to the Studio with focus on the cue that was current.
9. Unsaved text prompts only when leaving the Studio route itself: "You have unsaved text in cue 4. Leave without saving?" with "Stay and save" (default) and "Leave". The browser's own beforeunload prompt is used on tab close.

### 1.5 Navigation attributes for every screen

Each cell is a destination or action. Keyboard route is the shortest sequence from the previous page's main landmark. Escape is the key that leaves the transient surface, or "none" where the screen is a page and the key does nothing.

| Screen | Entry | Exit | Back path | Escape | Keyboard route |
|---|---|---|---|---|---|
| S00 Launch | Cold load of any route | Hands over to the requested route | Not applicable. Back leaves the site | none | Nothing to operate. The Skip link is not rendered until the page is ready |
| S01 Home | Header, direct link | Demo, Projects, About, Settings | Browser back | none | Skip link, then h1, then the primary link "Open the demo" |
| S02 About | Header, Home | Any header link | Home link in the breadcrumb row and browser back | none | Skip link, h1, table of contents list |
| S03 Demo | Header, Home primary | Projects ("Make your own project"), Home | Home | Leaves Listen mode if on | Skip link, h1, player, cue list. Listen is the button "Listen" |
| S04 Projects | Header | A project, Demo, Home | Home | Closes the New project panel | Skip link, h1, list, "New project" button |
| S05 Studio | Projects row, upload completion | Export, Audit log, Listen, Projects | Breadcrumb "Projects" and browser back | Closes the inspector at compact widths, cancels an inline edit, closes any dialog | Skip link, project nav, player, cue list (one stop), inspector |
| S06 Listen mode | Studio "Listen", `?mode=listen` | Studio | "Exit Listen mode" button, which is the first control after the player | Exits to the Studio | Skip link, Play button first. The first Tab stop inside the region is Play |
| S07 Export | Studio "Export" link, project nav | Studio, Audit log | Breadcrumb "Studio" | none | Skip link, h1, deliverables, explainer |
| S08 Audit log | Project nav | Studio, Export | Breadcrumb "Studio" | none | Skip link, h1, filter, table |
| S09 Settings | Header | Any header link | Browser back, and the link "Back to where you were" at the top that returns to the previous in-app route, or to Home when there is none | none | Skip link, h1, section list (anchor links), first control |
| S10 Project settings | Studio header button "Project settings" | Studio | Close button | Closes without saving | Dialog traps focus, first field |
| S11 Not found | Unknown URL | Home, Demo, Projects | Browser back and "Go back" button | none | Skip link, h1, three links |
| S12 Error | A thrown error | Retry, Home, Projects | "Go back" | none | Skip link, h1, Retry (first) |
| S13 Access needed | A 401 on an `/app` call | Back to the page after success | "Go to the demo" (no sign-in needed) | none | Skip link, h1, invite code field |

## 2. State definitions used on every screen

Each screen has the six states below. Words are fixed so test scripts can find them.

| State | Meaning | Rule |
|---|---|---|
| Empty | The load worked and there is nothing to show | Empty state component, one action |
| Loading | The load is in progress | Skeleton of the final layout after 200ms, `aria-busy`, a visible word |
| Error | The load or an action failed | Code in Plex Mono, plain message, correlation id for API errors, Retry or a way out |
| Success | An action completed | The result in the page itself, plus one polite sentence |
| Partial | Some data or some items failed | A banner naming what is missing and a per-item retry, with the rest usable |
| Offline | The network is unavailable | Banner "You are offline. Your edits are kept in this tab. Actions are paused." Actions that need the network are disabled with that reason. Text typed stays. No offline capability is claimed (ui.md section 7). If the page was never loaded the browser's own offline page appears, which the app cannot change |

## 3. S00 Launch screen (splash)

### 3.1 What it is and when it shows

A launch screen is the static first paint of the Booth shell. It exists so the first load never shows a blank page and the theme is right from the first frame. It is not a brand moment and it never delays the app.

| Rule | Value |
|---|---|
| Shown | Only on a cold load of the app shell. Never on route changes, reloads of a cached shell under 300ms, or return visits within a session |
| Minimum on screen | 0ms. It is removed the moment the shell is ready. It is never held to show an animation |
| Delay before it appears | 300ms after navigation start. Under 300ms nothing shows (UD-019 logic) |
| Maximum animation | One sweep of 480ms (`--gn-duration-splash`), played once, never looped |
| Maximum total before help appears | 4000ms |
| Failure at 12000ms | Error state below |

### 3.2 Layout

Full viewport on `--gn-surface-0`. The mark at 64px centered horizontally, positioned with its center at 40 percent of the viewport height. Under it, 24px below, the wordmark in Plex Sans 600 at 20px in `--gn-text-primary`. Under that, 16px below, a status line in Plex Sans 400 at 14px in `--gn-text-secondary`. Nothing else. No progress bar, because the load has no known fraction. No tagline, no version number, no illustration.

| Element | Dark | Light | Contrast |
|---|---|---|---|
| Background | `#121110` | `#fbf8f1` | not applicable |
| Mark brackets (`--gn-text-primary`) | `#ede6d6` | `#1d1a16` | 15.17 and 16.34 on surface 0 |
| Mark playhead (`--gn-accent`) | `#e0a458` | `#8f5c0c` | 8.64 and 5.34 on surface 0 |
| Wordmark | `#ede6d6` | `#1d1a16` | 15.17 and 16.34 |
| Status line (`--gn-text-secondary`) | `#b5ad9d` | `#4f483e` | 8.46 and 8.50 |

### 3.3 Sequence

| Time from navigation start | What the viewer sees |
|---|---|
| 0 to 300ms | The page background only, in the stored theme (system theme on a first visit) |
| 300ms | Mark and wordmark appear without fade |
| 300 to 780ms | The amber playhead crosses from the left bracket to the right bracket once, `--gn-ease-standard`. Under reduced motion it is drawn centered and does not move |
| 700ms | The status line "Starting the studio" appears if the shell is not ready. It is the only live text and is announced politely once |
| Shell ready | The launch screen is removed in one frame. The target route's skeleton or content appears under it with no cross-fade |
| 4000ms | The status line becomes "This is taking longer than usual." and a text button "Reload" appears below it |
| 12000ms | Error state |

### 3.4 States

| State | Treatment |
|---|---|
| Empty | Not applicable. The launch screen has no data |
| Loading | The sequence above |
| Error | At 12000ms: heading "The studio did not start" in Plex Sans 600 24px, one sentence "Check your connection, then reload. The sample clip needs no sign-in.", buttons "Reload" (primary) and "Open the demo" (secondary link to `/demo`). The message shows no code, because a launch failure has no taxonomy entry |
| Success | The shell is ready and the launch screen disappears |
| Partial | Fonts still loading: the launch screen does not wait for fonts. It uses the fallback stack in `tokens.css` and the page swaps fonts when they load (font-display swap) |
| Offline | The status line reads "You are offline." and the Reload button shows at once. If a cached shell exists it loads instead and no launch screen shows |

### 3.5 Accessibility and platform notes

The launch screen is a region with the status text only. No sound. Reduced motion removes the sweep. The theme is resolved before the first paint (04a section 15.1). A future native shell reuses the static version only (04a section 14). Nothing in the launch screen is claimed to exist in the repository today. On 2026-11-12 the Booth page was a single static page (GAP-002). Section 1.3 has the page files that exist now.

## 4. Screen specifications

Format for each screen: purpose, regions, then the six states. Layout sketches show the 1440 pixel studio layout and the compact layout. They are sketches of regions, not of styling.

### 4.1 S01 Home `/`

Purpose: state what the product is, the honest claim, what exists and what does not, and send the visitor to the demo in one action.

| Region | Spec |
|---|---|
| Hero | Display headline (Newsreader 44px): "A person approves every line." Sentence below in Plex Sans 17px: the REQ-PRD-004 claim, word for word from `ui.md` section 1. Primary button "Open the demo". Secondary link "How it works" to About. Max width 32ch for the headline, 56ch for the sentence |
| Status strip | One line: "Pre-alpha. The studio is Planned." until the studio exists. Plex Mono, `--gn-text-secondary`. A link to the Planned list on About |
| Facts | A definition list of three sourced facts, each labeled Verified with a source link or Assumption (REQ-PRD-005). No statistic without a label |
| Footer | Status "Pre-alpha", license, proof counter, link to the keyboard map |

No hero image, no carousel, no logo wall, no feature grid of icon cards, no testimonial, no stock photography. The page is one column at 80rem maximum, text left aligned, headline left aligned (not centered).

Responsive: the headline drops to 32px under 640px. The primary button is full width at compact.

| State | Treatment |
|---|---|
| Empty | Not applicable. Static page |
| Loading | Static page. No skeleton. If the proof counter is loading it reads "Property tests: loading" |
| Error | If the proof counter record cannot be read: "Property tests: record unavailable". The page is otherwise unaffected |
| Success | Not applicable |
| Partial | A fact whose source link is unavailable keeps its label "Verified" only if the source was verified in this repo, otherwise "Assumption" (GAP-056) |
| Offline | The page works if cached. Otherwise the browser's page. A banner shows "You are offline." when the connection drops while the page is open |

### 4.2 S02 About `/about`

Purpose: method, limits, the Planned list, license, where to read more.

Regions: h1 "About", a short table of contents (list of anchor links), sections "How a description is made", "What the scheduler guarantees", "What is not built yet" (the Planned list as a table with Status and Owner), "Limits and honest claims" (WCAG workflow support, no conformance claim, H96), "License and third-party notices", "Proof". Reading width 72ch. No display font on the title (UD-013, GAP-049). Responsive: table of contents collapses into a disclosure "On this page" at compact.

| State | Treatment |
|---|---|
| Empty | Not applicable |
| Loading | Static |
| Error | Not applicable, static content. An include that fails shows "This section could not be loaded." with Reload |
| Success | Not applicable |
| Partial | The Planned table with a missing owner shows "No owner yet" in `--gn-danger` text with the warning icon |
| Offline | As Home |

### 4.3 S03 Demo `/demo`

Purpose: show real pipeline output for a published clip without sign-in and without any AWS call (REQ-DEM-001). It is the Studio in a read-and-try mode.

| Region | Spec |
|---|---|
| Notice | Banner: "Sample content. Cue text is labeled Sample. No account, no upload, nothing leaves your browser." |
| Studio | The Studio layout (S05) with the cue list, inspector, player, timeline and Listen button, backed by the bundled JSON and the scheduler running in the browser |
| Interaction | Everything in S05 that does not need a server works on the in-memory copy. Approve, reject, extend, edit and gap edits change local state and recompute placement in the browser. A button "Reset the demo" restores the initial state |
| Not available | Upload, Delete, Audit download, audio mix. They are not rendered, and a line says "Available in your own project." |

Entry from Home primary and the header. Exit to Projects with "Make your own project" and to Home. Back: Home.

| State | Treatment |
|---|---|
| Empty | The bundle has no cues: heading "The sample clip is not available", sentence "The demo data could not be found.", links to About and Home. This is a real risk while the demo data path is empty (GAP-003). No fake data is shown |
| Loading | Skeleton of the Studio layout after 200ms. The bundle is local, so loading is brief |
| Error | Bundle fails to parse: code `E_NOT_FOUND`, message, Retry. Audio fails: banner with Retry and the text mirror stays |
| Success | After an action, the row and the polite region state the result. After a gap edit: "Speech map updated. 2 cues moved. 1 cue Unplaced." |
| Partial | Video loads but audio per cue fails for one cue: the banner in 04b section 10 ("The voice for cue 4 could not be loaded") |
| Offline | Works if the bundle and media are cached. If not, the banner says what is missing. No claim of offline support is shown |

### 4.4 S04 Projects `/app`

Purpose: list projects, create one by sample clip or upload, delete one.

| Region | Spec |
|---|---|
| Header row | h1 "Projects", primary "New project" |
| New project panel | Opens inline under the header row. Contains the clip picker (radio group) and the upload panel (04b section 23). Start analysis is the primary button of the panel |
| List | A table at 768px and up: Name, Clip duration, State (Created, Analyzed, Drafted, In review, Exported), Updated (local date), Actions (Open, Delete). A list of cards below 768px with the same fields |
| Footer line | "Projects are stored on the service for [retention]. See the retention note." The retention value comes from configuration (REQ-SEC-010) |

| State | Treatment |
|---|---|
| Empty | Empty state "No projects yet" (04b section 20). The New project panel is open |
| Loading | Skeleton table, 6 rows |
| Error | Code, message, correlation id, Retry, and the link "Open the demo" |
| Success | New project: focus to the project page h1 and "Project created." Delete: focus to the h1 of this page and "Project deleted." |
| Partial | A project whose deletion failed partly shows state "Deletion incomplete" with Retry delete. A project whose analysis stopped shows "Analysis stopped at stage 4" |
| Offline | Banner; New project and Delete disabled with the reason; Open still works for cached projects only if cached, else disabled with the reason |

### 4.5 S05 Studio `/app/[projectId]`

Purpose: the work. Analysis progress, then review.

Sketch of regions at 1440 pixels and wider (three regions):

```text
+------------------------------------------------------------------------------+
| mark Ghost Narrator   Home  Demo  Projects  About          Settings  [proj]  |
+------------------------------------------------------------------------------+
| Projects / Nosferatu clip   Studio | Export | Audit log      Listen  Export |
+------------------------------------------------------------------------------+
| 12 cues. 9 Placed, 1 Extended, 2 Unplaced.  7 of 12 reviewed. Export blocked |
+-----------------------+----------------------------------------+-----------+
| Cues      [filter]    | +----------------------------------+   | Cue 4     |
| 1  Hutter, in a high  | |                                  |   | Extended  |
| 2  Knock leans over   | |          video 16:9              |   | text      |
| 3  Villagers at the   | |                                  |   | frame     |
| 4  A coach with a   * | +----------------------------------+   | timing    |
| 5  Orlok stands in    | current cue line                       | critic    |
| 6  Ellen sits up      | [Back][Play][Fwd][Cue-][Cue+] 0:41     | actions   |
|                       | timeline: ruler, speech, read-aloud,   |           |
|                       | cue, pause                             |           |
+-----------------------+----------------------------------------+-----------+
| Pre-alpha   MIT   Property tests: not run yet        Keyboard shortcuts      |
+------------------------------------------------------------------------------+
```

Sketch at compact width (360 pixels):

```text
+------------------------------+
| mark   Menu         Settings |
+------------------------------+
| video 16:9 (sticky)          |
| [Play] [Back 5] [Fwd 5] More |
+------------------------------+
| 12 cues. 2 Unplaced.         |
| [All][Draft][Approved] ...   |
| 1 Hutter, in a high ...      |
|   Approved   Placed          |
| 2 Knock leans over ...       |
|   Approved   Placed          |
| 4 A coach with a ...        *|
|   Extended   Placed          |
+------------------------------+
| [Approve cue] [Reject] [Edit]|
+------------------------------+
```

The asterisk marks the row under the playhead (the amber tally on the row's right edge). Region sizes are in 04a section 13.

Sub-states of the Studio by project state:

| Project state | What the main area shows |
|---|---|
| Created | Upload complete or clip chosen. The stage list with Start analysis (primary). The invite code field when needed (S13) |
| Analyzing | The stage list (04b section 22) and the video. No cue list yet. The text "Analysis keeps running if you leave." |
| Drafted or In review | The full layout above |
| Exported | The full layout, plus a line in the summary "Exported 2026-11-14 14:32 WAT" |

| State | Treatment |
|---|---|
| Empty | Cue list empty state per cause (04b section 20). Inspector prompt "Select a cue to review it" |
| Loading | Skeleton of all regions after 200ms. The video shows "Loading video" |
| Error | Region-level errors: each region shows its own panel with code and Retry, so one failure does not blank the screen. A whole-project failure shows the error panel with "Back to Projects" |
| Success | Per action: the row updates, the summary updates, one polite sentence. Focus stays |
| Partial | Banner "3 of 12 drafts failed: E_VISION_INVALID" with "Retry failed drafts". The cue list shows the 9 cues. The missing shots are listed in the banner as links to the shots |
| Offline | Banner. Selecting, filtering and reading work. Approve, reject, extend, restore, export and analysis are disabled with the reason. Typed text stays in the editor |

Conflict (two tabs) and session expiry are in `04d-ui-journeys-and-acceptance.md`.

### 4.6 S06 Listen mode `/app/[projectId]?mode=listen`

Purpose: judge the track by ear, the way a blind viewer would. It is a mode, not a route.

Layout: single column at every width. Order: "Exit Listen mode" button, player stage, a large Play or Pause button (88px tall at compact, 64px otherwise, full width of the column up to 640px), the current cue as large text (Plex Sans 24px, 1.5 line height, `--gn-text-primary`, max 32ch), the readout, a toggle row (Mute original audio, Announce cues as text, Captions), then the transcript of descriptions, then "Mark for review".

| Rule | Spec |
|---|---|
| Plays | Only Approved and Extended cues. Never Draft or Rejected |
| Gesture | Audio starts only after the user presses Play. On a phone or browser that needs a gesture to unlock audio, the page says "Press Play to start the sound." before the first press (GAP-044) |
| Controls | Every action is a real button with a visible word. Letter keys are accelerators only inside the player region (GAP-024) |
| Audio failure | Playback pauses before the cue and shows the banner in 04b section 10. It never skips silently (GAP-025) |
| Extended cue | The video pauses, the cue plays, the video resumes. The line "Paused for 2.4 s" shows during the pause |
| Mark for review | Button "Mark for review" and `F`. Writes an audit record, not a status change. The row later shows "Marked" |
| Announce cues as text | Off by default (UD-010). On: each cue text goes to the polite region as it starts |
| Exit | "Exit Listen mode" button, Escape. Focus returns to the cue that was current, in the Studio |

| State | Treatment |
|---|---|
| Empty | No Approved or Extended cue: empty state "Nothing to listen to yet", action "Back to the studio" |
| Loading | The stage shows "Loading video", Play is disabled with "Video is loading", cue audio is fetched ahead of the playhead (the next three cues) |
| Error | Audio URL expired or failed: the audio failure banner. Video error: stage error with Retry |
| Success | Reaching the end: the current cue line reads "End of the clip." and the Play button reads "Play again". The polite region says "End of the clip. 9 descriptions played." |
| Partial | Some cues have audio, some not: the banner lists the cues without audio and offers "Play with text instead", which mirrors those cues as text for this session |
| Offline | Playback continues from loaded media. A cue whose audio is not loaded pauses playback with the banner. Mark for review is disabled with the reason |

### 4.7 S07 Export `/app/[projectId]/export`

Purpose: get the deliverables out, with the blocked state explained. Components: 04b section 24.

Regions: h1 "Export", the counts line, the Unplaced list when blocked, the deliverables list, the playback explainer, and "Copy link" only on the demo (a project has no public link; the project id is the only boundary, GAP-006, so the page does not offer sharing links for projects).

| State | Treatment |
|---|---|
| Empty | "Nothing to export yet" with "Back to the studio" |
| Loading | Skeleton of the deliverables list |
| Error | `E_EXPORT_BLOCKED` lists the cues as links. `E_POLLY` has Retry. Other codes per ui.md section 9 |
| Success | Row state "Ready" with file name, size, Download. Polite: "WebVTT exported. 11 cues." |
| Partial | WebVTT ready, audio mix failed. The ready file stays downloadable |
| Offline | Downloads of already created files work if the browser kept the link. Creating needs the network, so the buttons are disabled with the reason |

### 4.8 S08 Audit log `/app/[projectId]/audit`

Purpose: show the append-only decision history. Component: 04b section 26 table.

Regions: h1 "Audit log", a filter by cue (text field "Cue number"), the table, "Download redacted JSON" secondary button. No edit or delete controls.

| State | Treatment |
|---|---|
| Empty | "No decisions yet", action "Go to the studio" |
| Loading | Skeleton rows |
| Error | Code, message, Retry |
| Success | Download starts. Polite: "Audit log downloaded. Personal data and secrets are removed." |
| Partial | Download failed after the table loaded: inline error next to the button. The table stays |
| Offline | The loaded table stays readable. Download disabled with the reason |

### 4.9 S09 Settings `/settings`

Purpose: appearance, motion, audio preview, keyboard, data and privacy, account, about. Settings here are device settings, stored on this device only, except Account. Project voice and rate are not here. They live in S10 because they change a project (REQ-STU-012).

Layout: h1 "Settings". At 1024px and up, a left list of section links (anchor links, 200px) and the sections at 72ch. Below 1024px, the section links are a disclosure "On this page". Each section is an H2 with a fieldset-style group. Changes apply immediately and show "Saved on this device" in `--gn-text-secondary` beside the control. There is no Save button because nothing is sent to a server.

| Section | Control | Type | Default | Effect and storage |
|---|---|---|---|---|
| Appearance | Theme | Radio group: System, Dark, Light | System | Applies at once with a 240ms cross-fade. Stored on the device. Resolution order in 04a section 15.1 |
| Appearance | Density | Radio group: Comfortable, Compact | Comfortable | Row and control sizes per 04a section 12. A line explains "Touch screens always use the comfortable sizes." |
| Appearance | Preview | A live sample cue row and button that update as the choices change, labeled "Sample" | n/a | Lets the user judge theme and density without leaving the page |
| Motion | Reduce motion | Radio group: Follow system, Reduce | Follow system | Applies 04a section 10.4 substitutions. If the system asks for reduction the group shows "Your system asks for reduced motion" and Follow system is selected and the other option is still available to turn it on, never off |
| Audio preview | Voice preview | Button "Play sample cue" | n/a | Speaks one sample cue with the preview voice. Starts only on press. Never autoplays |
| Audio preview | Captions for the preview | Switch | On | The sample cue text is shown in a caption box under the button while it plays, and stays after. Off hides the box, the text is still in the page for screen readers |
| Audio preview | Announce cues as text in Listen mode | Switch | Off | UD-010. When On, each cue text is sent to the polite region as it starts |
| Keyboard | Single-key shortcuts | Switch | On | Turns off letter shortcuts everywhere (A, R, E, X, J, K, L, M, F, brackets, Shift+A). Ctrl or Cmd+K and Escape stay on. Space stays on only inside the player |
| Keyboard | Show shortcut hints on buttons | Switch | On | Shows the key on buttons at 1024px and up |
| Keyboard | Keyboard map | Button "Show keyboard map" | n/a | Opens the dialog from 04b section 19 |
| Data and privacy | Stored on this device | A list in plain words: theme, density, motion choice, shortcut choice, dismissed notices, unsaved cue text | n/a | Read only list |
| Data and privacy | Clear data on this device | Button | n/a | Opens a dialog "Clear data on this device": "This removes your settings and any unsaved cue text. Projects on the service are not affected." Buttons Cancel (default) and "Clear device data". Focus returns to the button, polite "Device data cleared." |
| Data and privacy | Your projects | Text with links | n/a | "Projects stay on the service until you delete them or the retention period ends: [retention value]." Links "Go to Projects" and the project audit download (needs a project) |
| Data and privacy | Telemetry | Text | n/a | "No telemetry is specified for this product." If a telemetry feature is ever added, a switch for it must exist here first (GAP-039). This sentence is removed when that happens, never left stale |
| Account | Identity | Text: "Signed in as [name]" or "Demo visitor. No account." | n/a | Depends on the identity model that does not exist yet (GAP-005) |
| Account | Invite code | Text field and "Apply" | empty | Applies a code for analysis (REQ-SEC-007). Error `E_AUTH_INVITE` inline |
| Account | Sign out | Button, only when signed in | n/a | Ends the session. Confirm not needed, nothing is lost. Focus goes to Home h1 |
| About | Version | Text: "0.1.0, pre-alpha" from package metadata | n/a | Read only |
| About | License | MIT for code, content license link | n/a | Links to LICENSE and THIRD_PARTY_NOTICES |
| About | Proof counter | The footer text | n/a | Same source (04b section 25) |
| About | Links | "About this product", "Known limitations", "Accessibility notes" | n/a | Internal links |

Not in settings in v1, on purpose: placement tolerance, pause budgets, project budget and any scheduler setting (no requirement or endpoint, GAP-030), and any voice that is not Polly Neural (REQ-EXP-006).

Project settings dialog (S10): fields Voice (select of Neural voices available to the project) and Speaking rate (select with steps from configuration). Above Save: "Changing the voice or rate re-measures every cue and re-runs the scheduler. Placed cues may move." Save is the primary button; Cancel is the secondary. On success the polite region says "Settings saved. 12 cues re-measured. 1 cue moved."

| State (S09) | Treatment |
|---|---|
| Empty | Not applicable. Settings always have values |
| Loading | The page renders from device values at once. The Account section shows a skeleton line until the session answers |
| Error | Account failure: inline error with code and Retry in that section only. Device sections are unaffected |
| Success | "Saved on this device" beside the control, and a polite sentence "Theme set to Light." |
| Partial | Device storage unavailable (private browsing): banner "This browser will not keep your settings. They apply until you close the tab." Controls still work |
| Offline | Fully usable. Account actions disabled with the reason |

| State (S10) | Treatment |
|---|---|
| Empty | Not applicable |
| Loading | Fields disabled with "Loading voices" until the list returns |
| Error | The voice list fails: `E_POLLY` inline, Retry, and the current voice stays selected |
| Success | Dialog closes, the Studio shows the sentence above |
| Partial | Re-measure fails for some cues: dialog stays open with "Updated 9 of 12 cues. 3 still use the old voice length: E_POLLY." Buttons "Retry the 3 cues" and "Keep the old voice" (reverts the choice) |
| Offline | Save disabled with the reason. The fields stay readable |

### 4.10 S11 Not found, S12 Error, S13 Access needed

| Screen | Content |
|---|---|
| S11 Not found | h1 "We could not find that page". Sentence "The link may be old, or the project may have been deleted." Three links: Home, Demo, Projects. A "Go back" button. Header present. Code `E_NOT_FOUND` in Plex Mono for a missing project |
| S12 Error | h1 "Something went wrong". Sentence "Nothing you typed was lost." only when true: the page reads the local unsaved text and says so, otherwise it says nothing about it. Correlation id in Plex Mono with a "Copy id" button. Buttons Retry (primary), Go back, Home. No stack trace, no raw output, no file paths |
| S13 Access needed | h1 "An invite code is needed" for analysis or "Sign in again" after expiry. A field "Invite code" or the sign-in form, button "Continue", link "Go to the demo (no code needed)". After success the user returns to the page and to the cue they were on, and unsaved text is restored |

| State | S11 | S12 | S13 |
|---|---|---|---|
| Empty | Not applicable | Not applicable | Not applicable |
| Loading | Static | Retry shows "Retrying" | Continue shows "Checking" |
| Error | Not applicable | A failed retry updates the correlation id and message | `E_AUTH_INVITE`: "That code is not valid." with the field focused |
| Success | Not applicable | Page reloads to the route | Returns to the route, polite "Signed in." or "Code accepted." |
| Partial | Not applicable | Not applicable | Session restored but the project failed to load: lands on S12 for that route |
| Offline | Links work if cached. "You are offline." line | Retry disabled with the reason | Continue disabled with the reason |

## 5. Demo mode and judge path

The judge has under three minutes and no account. The path below is the specified product behavior for `/demo`. It names the control for each step. The step numbers are the test script for the 3 minute demo and must work with the keyboard alone.

### 5.1 Requirements on the demo

1. No sign-in. No AWS call. No upload. All state is in memory and resets on reload or "Reset the demo".
2. The data is a real pipeline output bundle for a published clip with a stated license. Hand-written cue text carries the label "Sample" (REQ-DEM-002). The bundle is empty today and the print rights are unresolved, so this path is blocked until they are decided (GAP-003, GAP-015).
3. Every number on screen is read from the bundle or computed in the browser by the shared scheduler. The proof counter reads "Property tests: not run yet" until a recorded run exists (GAP-014).
4. The tab never fires a sound without a press.

### 5.2 The path

| Step | Time (cumulative) | Where | Control and key | What the judge sees and hears |
|---|---|---|---|---|
| 1 | 0:00 | Home | "Open the demo" link, Enter | The demo opens with the sample project loaded, no tour (UD-020) |
| 2 | 0:10 | Demo | Tab to the cue list, Down to cue 3 (Draft) | Inspector shows the text, confidence "High, 0.91", the critic findings and provenance |
| 3 | 0:25 | Demo | `A` or button "Approve cue" | Row becomes Approved and Placed or Unplaced. Summary updates. Polite sentence "Cue 3 approved. Placed at 00:00:34:06." |
| 4 | 0:45 | Demo | Down to cue 5 (Approved, Unplaced, `no-gap`) | Reason line "No gap near this shot is long enough for the cue." Summary: "Export is blocked until these are resolved." |
| 5 | 1:00 | Demo | "Correct speech map" in the resolver | The gap editor opens with the banner. The list shows the speech span that blocks cue 5 |
| 6 | 1:15 | Demo | Edit End to a shorter time, or press "Earlier 1 s" on End | Preview line updates: "If saved: 1 cue moves, 0 cues Unplaced." |
| 7 | 1:30 | Demo | Save | Cue 5 becomes Placed. The block settles on the timeline in 280ms (or jumps under reduced motion). Polite: "Speech map updated. 1 cue moved. 0 cues Unplaced." The audit record is local to the demo |
| 8 | 1:40 | Demo | Cue 4, `X` | Cue 4 becomes Extended with "Extended pause of 2.4 s" |
| 9 | 1:55 | Demo | "Listen" button | Listen mode opens. "Press Play to start the sound." |
| 10 | 2:00 | Listen | Play, Space | The clip plays with the descriptions at their scheduled times. Extended cue 4 pauses the video |
| 11 | 2:30 | Listen | "Exit Listen mode", Escape | Back to the Studio, focus on the current cue |
| 12 | 2:40 | Demo | "Export" link | Export page: counts, "Export WebVTT" enabled. Download works. The explainer states the H96 limit |
| 13 | 2:55 | Footer | Read | "Property tests: not run yet" or the recorded count. No invented number |

If the browser blocks audio, step 10 shows the banner "Press Play to start the sound." and the option "Play with text instead". If the bundle is missing, the state is the Empty state of S03. If steps 5 to 7 cannot run, the owner shortens the script. The spec does not allow a faked interaction or pre-rendered screens presented as live (GAP-015).

### 5.3 Judge aids

| Aid | Spec |
|---|---|
| Reset the demo | Ghost button in the Demo banner. Restores the bundle. Focus stays on the button. Polite "Demo reset." |
| What am I looking at | A disclosure "Guide to this screen" in the Demo banner listing the three lines of the onboarding (Drafts are machine text. You approve each cue. The scheduler never overlaps speech.) |
| Keyboard map | Footer link and `?` |
| Honesty line | In the banner: "This is a pre-alpha. Placement is computed here in your browser by the same code the service uses." only when that is true |
| Screen reader note | The disclosure states that Listen mode is silent for screen readers unless "Announce cues as text" is on |

## 6. Responsive and mobile treatment, screen by screen

There is no mobile app. The phone and tablet experience is the responsive Booth (GAP-044). A future native shell inherits tokens per 04a section 14 and is out of scope.

| Screen | 320 to 639 | 640 to 1023 | 1024 and up |
|---|---|---|---|
| S01 Home | One column, headline 32px, full width primary | One column, headline 44px | Two columns: headline left at 8 columns, facts right at 4 |
| S02 About | One column, table of contents as a disclosure | One column | Left list of sections (200px), content 72ch |
| S03 Demo, S05 Studio | Sticky video, list, bottom action bar, inspector as a bottom sheet | Video, then list and inspector side by side from 768px | Two regions at 1024, three at 1440 (04a section 13.2) |
| S04 Projects | Cards | Table | Table |
| S06 Listen | Single column, 88px Play | Single column, 64px Play | Single column, 64px Play, centered at 640px |
| S07 Export | One column | One column | Deliverables left, explainer right |
| S08 Audit | Definition list | Table | Table |
| S09 Settings | One column, sections as a disclosure list | One column | Section list left, sections right |
| S10 Dialog | Bottom sheet | Centered dialog 480px | Centered dialog 480px or 640px |
| Overlays | Palette full width minus 32px | 560px | 560px |

Phone specifics:

1. Swipe gestures never approve, reject or delete. A decision always needs a button press. Reason: a slip of the thumb must not write an audit record, and a swipe has no accessible equivalent that is as clear as a button (WCAG 2.5.1 and 2.5.7 as diagnostics).
2. The bottom action bar leaves the system gesture area free: its bottom padding is the safe-area inset plus 8px.
3. Orientation: both. In landscape under 500px high the video takes the full width and the list scrolls beside it at 40 percent.
4. The software keyboard: the sticky video unpins while a field has focus, the editor scrolls into view above the keyboard, and the bottom bar hides until the field loses focus.
5. Audio needs a press to start (GAP-044). A start accuracy target for descriptions is within 250 ms of the scheduled time on supported browsers, and the page does not claim more than has been measured.
6. Supported browsers: the current and previous major versions of Chrome, Edge, Firefox and Safari on desktop, and Safari on iOS and Chrome on Android. This list is a proposal for the owner to confirm and test. No test has been run (GAP-044).
