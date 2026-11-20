# UI design spec, part D: journeys, copy, accessibility and acceptance

Part of the UI design specification. Tokens: [`04a-ui-tokens.md`](04a-ui-tokens.md). Components: [`04b-ui-components.md`](04b-ui-components.md). Screens: [`04c-ui-screens.md`](04c-ui-screens.md). Gap ids refer to [`02-findings.md`](02-findings.md). Journey endpoints and codes come from `ghost-narrator-ui/ui.md` sections 6, 9 and 12.

**Citation note on removed files:** The `ghost-narrator-ui/ui.md` named above was removed from the repository, so that path and its section numbers are historical and not a readable source. The current source for visual identity is `docs/adr/0009-visual-identity.md` with the `--gn-*` tokens in `tokens.css` at the repository root. This document and parts `04a` to `04c` are the current UI design spec. There is no replacement for the Stitch prompt pack `ghost-narrator-ui/STITCH_PROMPT.md`; it was removed with the `stitch_ghostnarrator/` export folder.

## 1. How to read the journeys

Each journey is a table. Columns: the step, what the person does, what the interface does, where focus goes, and what a screen reader hears. "Polite" and "Alert" are the two live regions in 04b section 27. Any step that says "none" for focus means focus stays where it was. Every journey ends at a stated screen and lists its recovery path, so none ends in a dead end.

Personas: the describer (works through the Studio), the reviewer (blind or low-vision, uses Listen mode with a screen reader), the judge (the demo path in 04c section 5), and the developer (the CLI, covered in section 15).

## 2. Journey 1: first run

Persona: describer, first visit, no account. Start: Home.

| Step | Person does | Interface does | Focus | Announcement |
|---|---|---|---|---|
| 1 | Opens the site | Launch screen only if load exceeds 300ms (04c section 3), then Home | h1 | Polite: "Ghost Narrator, home" |
| 2 | Reads the claim, presses "Open the demo" | Demo opens with the sample project loaded and the three line guide (Drafts are machine text. You approve each cue. The scheduler never overlaps speech.) | h1 of Demo | Polite: "Demo, sample project. 6 cues." |
| 3 | Dismisses the guide | Guide closes, dismissal stored on the device | The Studio region heading | none |
| 4 | Selects cue 1 | Inspector shows the cue | Stays on the row | none |
| 5 | Chooses "Make your own project" in the Demo banner | Projects opens with the New project panel open and the sample clip preselected | h1 of Projects | Polite: "Projects. No projects yet." |
| 6 | Presses "Start analysis" | Creates the project (Journey 2 step 4 onward) | h1 of the project | Polite: "Project created." |

Recovery: at any step the header offers Home, Demo, Projects, About and Settings. If the demo bundle is missing, step 2 lands on the Empty state of the Demo with links out (04c section 4.3).

## 3. Journey 2: upload

Persona: describer, signed in or holding an invite code. Start: Projects.

| Step | Person does | Interface does | Focus | Announcement |
|---|---|---|---|---|
| 1 | Presses "New project" | Panel opens under the header row. Limits are visible: "Up to 300 seconds and 500 MB. MP4 or WebM." | First control in the panel | Polite: "New project panel opened" |
| 2 | Presses "Choose a video" and picks a file | File name shown as escaped text, size shown, "Remove" offered. A file over the limit is refused here and again by the server | Stays on the button | Polite: "demo.mp4, 412.6 MB selected" |
| 3 | Presses "Start analysis" | Creates the project, requests the upload URL, uploads directly. Progress "412.6 of 480.0 MB" in Plex Mono. "Cancel upload" is available | Stays on the button, which becomes "Uploading" | Polite at 25, 50, 75 and 100 percent only: "Uploading, 50 percent" |
| 4 | Waits | On completion the Studio opens in state Created, then starts the analysis if the cap and code allow | h1 of the project | Polite: "Upload complete. Starting analysis." |
| 5 | Sees the stage list | Seven stages, running stage marked | none | Polite on each stage end, merged to one per 5 seconds |

Failure and recovery:

| Failure | What the person sees | Way out |
|---|---|---|
| Too large (`E_INGEST_TOO_LARGE`) | Inline under the field: "This file is longer or larger than the limit." with the limits | Choose another file. The field keeps focus |
| Unsupported (`E_INGEST_UNSUPPORTED`) | "This file is not a video the studio can read." | Choose another file |
| Upload interrupted | "The upload stopped at 61 percent. Choose the file again to restart it." | The button "Choose a video" |
| Upload URL expired | The same sentence, because the upload restarts from the start | Same |
| No invite code (`E_AUTH_INVITE`) | The Access needed screen (04c section 4.10) | Enter a code or "Go to the demo" |
| Daily limit (`E_CAP_EXCEEDED`) | "The daily limit is reached. Try the demo or return tomorrow." | Link "Open the demo" |

## 4. Journey 3: analysis and draft

Persona: describer. Start: Studio, state Created or Analyzing.

| Step | Person does | Interface does | Focus | Announcement |
|---|---|---|---|---|
| 1 | Presses "Start analysis" if not started | Stage list appears. Button becomes "Analysis running" and is disabled with the reason "Stages are running." | The stage list heading | Polite: "Analysis started. Stage 1 of 7, Probe." |
| 2 | Waits or leaves | The run continues. The page states "Analysis keeps running if you leave." Polling every 2 seconds while a stage runs | none | Polite per stage |
| 3 | A stage fails for one shot | The stage shows Failed with code and sentence. Earlier work stays. Other shots continue (REQ-DRF-006) | none | Alert: "Stage 5, Drafts, failed for shot 7: E_VISION_INVALID." |
| 4 | Presses Retry on that shot | Stage row shows "Retrying" | Stays on Retry | Polite: "Retrying shot 7." |
| 5 | All stages end | The cue list appears with Draft cues. The summary is announced. Focus does not move | none | Polite: "Drafts ready. 12 cues, all Draft." |
| 6 | Presses "Skip to the cue list" link that appears at the top of the stage list when done | Focus moves to the first cue row | First row | none |

Partial: if some drafts fail, the banner "3 of 12 drafts failed: E_VISION_INVALID" with "Retry failed drafts" appears and the 9 cues are usable. If all drafts fail, the Empty state "No drafts were produced" with "Retry failed stages".

## 5. Journey 4: review

Persona: describer. Start: Studio with Draft cues.

| Step | Person does | Interface does | Focus | Announcement |
|---|---|---|---|---|
| 1 | Tabs into the cue list | List is one tab stop. Focus lands on the selected row, or the first row | The row | Row name: cue text, then status, result, window, duration |
| 2 | Presses Down to move through rows | Focus moves, selection does not | Next row | Row name |
| 3 | Presses Enter | Row becomes selected. Inspector fills. Player seeks to the cue's start without playing | The row | Polite: "Cue 3 selected" |
| 4 | Presses the player's Play or the preview "Hear this cue" | Plays the cue's voice with the video muted, or the video segment. Sound starts only on this press | Stays | none |
| 5 | Reads text, timing, critic findings | Provenance is visible | none | none |
| 6 | Chooses one of Approve cue, Reject, Edit | Journeys 5, 7 and 6 | per journey | per journey |
| 7 | Presses Down to the next row | Selection does not advance by itself (GAP-052) | Next row | Row name |

## 6. Journey 5: approve

Persona: describer. Start: a Draft cue selected.

| Step | Person does | Interface does | Focus | Announcement |
|---|---|---|---|---|
| 1 | Presses "Approve cue" or `A` on the row | Button shows "Approving". Row shows "Saving". A second press within 400ms is ignored | Stays | none |
| 2 | Waits under a second | The service runs the transition, records the decision and reruns the scheduler | Stays | none |
| 3 | Result arrives | Row reads Approved and Placed or Unplaced. Inspector header reads "Approved by you at 14:32 WAT". Summary updates. Toast "Cue 4 approved" with "Edit cue". The toast has no Undo (04b section 8.3) | Stays on the row | Polite: "Cue 4 approved. Placed at 00:00:41:14. 8 of 12 reviewed." |
| 4 | Selects the next cue | As Journey 4 step 2 | Next row | Row name |

Failure: `E_STATE_ILLEGAL_TRANSITION` shows "That action is not allowed for a cue that is Rejected." and the row refreshes to its true state. A measurement not yet available disables the button with "Measuring the cue. Approve is available once the voice length is known." An Unplaced result is a normal outcome: the row shows the reason and the resolver opens on request (Journey 8).

Approve all in view: Shift+A opens the review gate dialog (04b section 16.2). Result: "Approved 7, skipped 1." with a link to the skipped cue.

## 7. Journey 6: edit

Persona: describer. Start: any cue selected.

| Step | Person does | Interface does | Focus | Announcement |
|---|---|---|---|---|
| 1 | Presses Edit or `E` | The cue text becomes a text area. If Approved or Extended, the line "Saving returns this cue to Draft and re-measures it." shows above it | The text area | Polite: "Editing cue 4" |
| 2 | Types | Word count and estimated seconds update after 400ms of quiet. Nothing is announced while typing | Stays | none |
| 3 | Presses Ctrl or Cmd+Enter, or Save | Save shows "Saving". Text stays on screen | Stays | none |
| 4 | Result arrives | The cue is Draft. Toast "Cue 4 saved as Draft" with "Undo text change". Row refreshes | The row | Polite: "Cue 4 saved as Draft. Re-measured: 3.1 s." |
| 5 | Presses Escape instead of Save | The edit is discarded after "Discard your changes?" only if text changed; the dialog is small, default focus on "Keep editing" | The text area or the row | none |

Failure: network drop keeps the text and shows "You are offline. Your edit is kept in this tab." Save is disabled with the reason. When the connection returns, the banner clears and Save is enabled. Server error: inline code and Retry; the text stays. A conflict is Journey 9.

## 8. Journey 7: reject and restore

| Step | Person does | Interface does | Focus | Announcement |
|---|---|---|---|---|
| 1 | Presses Reject or `R` on a Draft, Approved or Extended cue | Row shows "Saving", then Rejected. Text stays readable. Toast "Cue 4 rejected. Restoring returns the cue to Draft." with "Restore to draft" | Stays | Polite: "Cue 4 rejected. 7 of 12 reviewed." |
| 2 | Presses "Restore to draft" in the toast or the inspector | Row becomes Draft. The earlier Approved or Extended status is not brought back | Stays | Polite: "Cue 4 restored to Draft." |
| 3 | Reviews and approves again | Journey 5 | | |

No reason dialog exists, because the decision record has no reason field (GAP-011). If the owner adds a reason, a dialog with a single optional text field "Reason (optional)" would be added with Cancel and "Reject cue", and the record would store it. This spec does not assume it.

## 9. Journey 8: extend

| Step | Person does | Interface does | Focus | Announcement |
|---|---|---|---|---|
| 1 | Selects an Approved cue, presses Extend or `X` | The inspector first shows what will happen: "The video will pause for about 2.4 s while this cue plays." as the button's description. The press is the confirmation | Stays | none |
| 2 | Result arrives | Cue becomes Extended, a pause block appears on the Pause lane, the row reads "Extended pause of 2.4 s". Toast "Cue 4 extended" with "Revert to standard" | Stays | Polite: "Cue 4 extended. Pause of 2.4 s at 00:00:41:14." |
| 3 | Presses "Revert to standard" or `A` | Cue becomes Approved again, pause block removed | Stays | Polite: "Cue 4 is Approved again. No pause." |

Failure: `pause-budget` makes the cue Unplaced with "The pause would be longer than the limit for one pause or for the project." The resolver offers Edit and "Ask for a shorter version".

## 10. Journey 9: conflict resolution

This journey covers three conflicts. Two of them are undefined in the source specs and are proposed here as the minimum needed to avoid silently overwriting a human decision (GAP-028). The cue record needs a version field and a stale-write error before these can be built.

### 10.1 Unplaced cue (scheduler conflict)

| Step | Person does | Interface does | Focus | Announcement |
|---|---|---|---|---|
| 1 | Follows "Go to the first Unplaced cue" in the summary | Row selected, inspector opens with the resolver as its first section and the reason sentence | The row | Polite: "Cue 5 selected. Not placed: no gap near this shot is long enough." |
| 2 | Chooses an option in scheduler order: "Ask for a shorter version", "Extend", "Edit text", "Correct speech map" | The chosen option runs (Journeys 6, 8 or the gap editor) | per option | per option |
| 3 | Option changes the result | Schedule reruns. The row updates. Resolver closes if Placed | The row | Polite: "Cue 5 placed at 00:00:52:20. 1 cue still Unplaced." |
| 4 | No option works | The resolver says "No option places this cue. Reject it, or edit the text." with Reject and Edit | The resolver | none |

### 10.2 Speech map correction that breaks a placement

| Step | Person does | Interface does | Focus | Announcement |
|---|---|---|---|---|
| 1 | In the gap editor changes a span | Preview line: "If saved: 2 cues move, 1 becomes Unplaced." | The field | Polite once after 400ms of quiet |
| 2 | Presses Save | Saves, writes an audit record, reruns the scheduler | The Save button then the row list | Polite: "Speech map updated. 2 cues moved. 1 cue Unplaced." |
| 3 | Wants to go back | Toast "Speech span edited" with "Restore previous span", which saves a second correction | Stays | Polite: "Previous span restored." |

### 10.3 Two tabs edit the same cue (stale write)

| Step | Person does | Interface does | Focus | Announcement |
|---|---|---|---|---|
| 1 | Saves a change in tab A after tab B changed the cue | The service refuses with a new version conflict error code (status 409, name to be added to the taxonomy) | Stays | Alert: "Cue 4 changed in another tab. Your change was not saved." |
| 2 | Reads the inline message | Row shows "Changed in another tab. Reload this cue." with "Reload". The typed text is kept in the editor and shown beside the latest saved text in a two column comparison | The Reload button | none |
| 3 | Presses Reload | The row refreshes to the server version. The typed text stays in the editor with a banner "Your text is kept. Save it to apply it on top of the latest version." | The text area | Polite: "Cue 4 reloaded." |
| 4 | Saves | A normal edit on the new version | The row | Polite per Journey 6 |

## 11. Journey 10: export

| Step | Person does | Interface does | Focus | Announcement |
|---|---|---|---|---|
| 1 | Follows "Ready to export" (primary Export link) | Export opens. Counts line: "9 Placed, 1 Extended, 0 Unplaced, 2 Rejected, 0 Draft" | h1 | Polite: "Export. Ready." |
| 2 | Presses "Export WebVTT" | Button shows "Exporting". A file named from the project and a timestamp downloads. The sidecar row appears if Extended cues exist | Stays | Polite: "WebVTT exported. 11 cues." |
| 3 | Presses "Create audio mix" (optional) | The mix dialog (04b section 24) opens. Confirm starts rendering. A stage line shows "Rendering audio" with elapsed time. The dialog closes and the row shows progress | The dialog title, then the row | Polite: "Audio mix started." and on end "Audio mix ready." |

Blocked: if any Approved cue is Unplaced the button is disabled with "Export is blocked until 2 cues are placed." and links to the cues. Selecting a link goes to the Studio with that cue selected. Failure: `E_EXPORT_BLOCKED` repeats the list. `E_POLLY` offers Retry on the mix and leaves the WebVTT download intact.

## 12. Journey 11: share

There is no sharing feature in the requirements. A project has no public link, because the project id is the only access boundary and visitor isolation does not exist (GAP-006). The supported ways to hand a result to someone are:

| Way | Where | How |
|---|---|---|
| Hand over files | Export | Download the WebVTT and the sidecar, send the files |
| Hand over the demo view | Demo | "Copy link to this view" copies the `/demo` URL with the current `mode` and `cue` values. It reveals no project data |
| Hand over a reading of the track | Export | "Copy descriptions as text" copies the transcript of Approved and Extended cues with timecodes |

A "Share project" link is not offered and the interface says why when the user looks for it: Export includes the line "Projects are private to this session. To share the result, download the files." If the owner adds project sharing, it needs an access model first (GAP-005, GAP-006).

## 13. Journey 12: error recovery

| Situation | What the person sees | Recovery |
|---|---|---|
| Network drops during review | Banner "You are offline. Your edits are kept in this tab. Actions are paused." | Reads and filters still work. On return the banner clears and a polite "Back online." |
| Service error on an action | Inline error with code, message, correlation id, Retry | Retry. If it fails twice, "Copy details" copies code and id |
| One region fails | That region shows its panel. The rest works | Retry in the region |
| Whole route fails | Error screen with correlation id | Retry, Go back, Home, Projects |
| Audio for a cue fails in Listen mode | Playback pauses before that cue with the banner | Retry, Skip description, or Play with text instead |
| Browser crash with unsaved text | On return, banner "Your unsaved edit to cue 4 was kept. Restore it or discard it." | Restore or discard |
| Deleted project opened | Not found screen with code `E_NOT_FOUND` | Links to Projects and Home |

Rule: a message names what happened and what to do. It never blames the user, never shows a stack trace, raw model output or a file path (REQ-SEC-005).

## 14. Journey 13: session expiry

The identity model does not exist (GAP-005). This journey specifies the interface contract that model needs. A new session expired error code (status 401, name to be added to the taxonomy) and the existing `E_AUTH_INVITE` are the two triggers.

| Step | Person does | Interface does | Focus | Announcement |
|---|---|---|---|---|
| 1 | Takes an action after the session ended | The action does not run. The page shows the Access needed screen as a sheet over the page, not a navigation: "Sign in again" | The sheet title | Alert: "Your session ended. Sign in to continue. Your work on this page is kept." |
| 2 | Reads | The sheet says what is kept: typed text, selection, filter, scroll position. It names what is not: the action that failed | none | none |
| 3 | Signs in or enters the invite code | "Continue" shows "Checking". The form allows paste and a password manager, with no puzzle or memory test | Stays | none |
| 4 | Succeeds | Sheet closes. The failed action is not repeated. A polite line says "Signed in. Press Approve cue again." with focus returned to the control that failed | The control | Polite: "Signed in. Your action was not applied." |
| 5 | Chooses "Go to the demo" instead | Opens the demo. The unsaved text remains in local storage for the next visit | h1 of Demo | Polite: "Demo" |

## 15. Journey 14: the developer (CLI)

Persona: developer. Start: terminal. The CLI is Planned and its output follows the same voice (`ui.md` section 10). Specified here to keep one voice across surfaces (GAP-051).

| Step | Person does | CLI does | Exit code |
|---|---|---|---|
| 1 | Runs the lint command with a path | Prints one finding per line: `path:line:col  error  video-description-track  message`, then the hint on the next line | 1 if any finding has severity error |
| 2 | Adds `--json` | Prints an array of findings with file, line, column, rule, severity and hint | same |
| 3 | Runs on a clean tree | Prints "No videos without a description track or documented alternative found." and a note that this checks markup, not description quality | 0 |
| 4 | Passes a bad argument | Prints a usage line that includes the `lint` subcommand | 2 |

Rules: output never says compliant, conformant or passes WCAG. Color is optional and off when `NO_COLOR` is set or the output is not a terminal. Nothing is conveyed by color alone. No emoji. The CLI never writes to scanned files. The usage line shown in docs and screenshots must be `usher lint [paths...]`, not the shorter form in the prompt pack (GAP-051).

## 16. Copy rules

### 16.1 Rules

1. Sentence case everywhere, including buttons, headings and menu items. Uppercase only for the three micro-label places (04a section 5.4).
2. Short sentences. One idea each. A period ends a sentence. Buttons and headings have no period.
3. No em dash, no en dash as a dash, no look-alike dashes, no emoji. Numeric ranges use "to". The enforced list is in `scripts/check-style.mjs`. The banned phrases are not repeated here.
4. Say what happened and what to do. Errors have a code in Plex Mono, a plain message, and either a Retry or a way out.
5. Buttons are verbs that name the result: "Approve cue", "Export WebVTT", "Delete project and all its data". Never "OK", "Submit", "Yes" or "No" alone.
6. Status words are fixed: Draft, Approved, Rejected, Extended, Placed, Unplaced, Gap. No synonyms ("Pending", "Accepted", "Declined", "Failed to place").
7. Plain-language subtitles for project names on first use: Booth, Studio for reviewing descriptions. Projectionist, Scheduler library. Usher, Command line check for description tracks.
8. Every statistic, price and date is labeled Verified (with a source) or Assumption (REQ-PRD-005). Sample data is labeled Sample.
9. Never claim conformance. Say "supports a WCAG 1.2.5 workflow", never "WCAG compliant", "accessible", "fully accessible" or "passes WCAG".
10. Never describe the logo as existing (04a section 2.4). Never describe a mobile app. Never describe offline support.
11. The product addresses the person as "you" only where an action is theirs ("Approved by you"). It does not say "we" for the service except in the error line "We could not find that page".
12. Dates: local date `YYYY-MM-DD` with the zone abbreviation next to a time. Numbers per 04a section 5.5.

### 16.2 Cue text rules in the editor (description guidelines)

These come from `.kiro/steering/description-guidelines.md` and shape the editor's help text and validation. The help line under the text area: "Describe what is visible now, in present tense. One idea. About 5 to 20 words."

| Rule | Editor behavior |
|---|---|
| Present tense, plain words | Help line only. No automatic rewrite |
| Name a character only after the cast list or an earlier cue introduced them | Critic category "Continuity" explains it. The editor does not block |
| Do not interpret ("she is sad") | Critic category "Speculation". The sentence names the phrase: "'is sad' reads as a guess about feeling. Describe what is visible." |
| One idea, 5 to 20 words | Over 20 words shows the warning in 04b section 8.2. Under 3 words shows "Very short. Check that it says enough." |
| Do not repeat the dialogue | Critic category "Duplication" |
| Title cards are read aloud as written | A read-aloud block is not editable as a cue. Its row says "Read aloud as written" |
| No markup in cue text | Plain text only. Pasted markup is stripped and a polite line says "Formatting removed." |

### 16.3 Microcopy: buttons and links

| Place | Text |
|---|---|
| Home primary | Open the demo |
| Home secondary | How it works |
| Projects | New project, Open, Delete |
| Upload | Choose a video, Remove, Cancel upload, Start analysis |
| Stage | Start analysis, Retry, Retry failed drafts, Retry failed stages |
| Review | Approve cue, Reject, Edit, Save, Cancel, Extend, Revert to standard, Restore to draft, Ask for a shorter version, Show more, Show less |
| Resolver | Correct speech map, Edit text, Go to the first Unplaced cue |
| Gap editor | Add speech span, Edit, Remove, Save, Cancel, Earlier 1 frame, Later 1 frame, Earlier 1 s, Later 1 s, Restore previous span |
| Player | Play, Pause, Back 5 s, Forward 5 s, Previous cue, Next cue, Previous shot, Next shot, Listen, Exit Listen mode, Mark for review, Play with text instead, Skip description |
| Export | Export WebVTT, Create audio mix, Download, Copy descriptions as text |
| Dialog | Cancel, Approve 8 cues, Delete project and all its data, Clear device data, Keep editing, Leave, Stay and save |
| Access | Continue, Go to the demo, Sign out |
| Errors | Retry, Go back, Home, Copy id, Copy details, Reload |

### 16.4 Microcopy: status and announcements

| Event | Visible | Polite or alert sentence |
|---|---|---|
| Page loaded | Page h1 | "[Page name]" |
| Cue selected | Inspector | "Cue 3 selected" |
| Approved | Badge, toast | "Cue 3 approved. Placed at 00:00:34:06. 8 of 12 reviewed." |
| Approved, Unplaced | Badge, reason | "Cue 3 approved. Not placed: no gap near this shot is long enough." |
| Rejected | Badge, toast | "Cue 3 rejected. 7 of 12 reviewed." |
| Restored | Badge | "Cue 3 restored to Draft." |
| Extended | Badge, pause block | "Cue 4 extended. Pause of 2.4 s at 00:00:41:14." |
| Edited | Badge, toast | "Cue 4 saved as Draft. Re-measured: 3.1 s." |
| Cue moved by the scheduler | Highlight | "Cue 4 moved to 00:00:31:08, fits." |
| Speech map saved | Summary | "Speech map updated. 2 cues moved. 1 cue Unplaced." |
| Filter changed | Count line | "7 Approved cues" |
| Stage change | Stage list | "Shots done, 14 shots. Title cards running." |
| Stage failed | Stage list | Alert: "Stage 5, Drafts, failed for shot 7: E_VISION_INVALID." |
| Export done | Row | "WebVTT exported. 11 cues." |
| Offline | Banner | Alert: "You are offline. Actions are paused." |
| Back online | Banner clears | "Back online." |
| Session ended | Sheet | Alert: "Your session ended. Sign in to continue. Your work on this page is kept." |

### 16.5 Microcopy: errors (existing taxonomy, then proposed)

The first table is `ui.md` section 9, unchanged. The second is proposed and needs entries in the shared taxonomy before it is built (GAP-028, GAP-025).

| Code | Message | Retry |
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

| Proposed code | Message | Used in |
|---|---|---|
| Version conflict, new code (409) | This cue changed in another tab. Your change was not saved. | Journey 9.3 |
| Session expired, new code (401) | Your session ended. Sign in to continue. | Journey 13 |
| Audio unavailable, new code (502) | The voice for cue [n] could not be loaded. | Listen mode, preview |
| Client only, no code | You are offline. Your edits are kept in this tab. | Offline banner |

Unplaced reasons, unchanged from `ui.md` section 9: `no-gap`: "No gap near this shot is long enough for the cue." `outside-tolerance`: "The nearest gap is more than the allowed distance from the shot." `order-conflict`: "Placing this cue would put it after a cue from a later shot." `pause-budget`: "The pause would be longer than the limit for one pause or for the project."

### 16.6 Microcopy: empty states, confirmations, banners

Empty states are in 04b section 20. Confirmations:

| Dialog | Title | Description | Confirm |
|---|---|---|---|
| Approve all in view | Approve all Draft cues in view | You are approving 8 Draft cues. Each approval is recorded under your name. | Approve 8 cues |
| Delete project | Delete this project | This removes the video, frames, cues and audit records. [Retention note.] This cannot be undone. | Delete project and all its data |
| Clear device data | Clear data on this device | This removes your settings and any unsaved cue text. Projects on the service are not affected. | Clear device data |
| Leave with unsaved text | Leave without saving | You have unsaved text in cue 4. | Leave (Stay and save is the default) |
| Create audio mix | Create the audio mix | Renders the original audio with the descriptions mixed in. Takes about [n] minutes. Cost: [value], Assumption. | Create audio mix |

Banners: Offline: "You are offline. Your edits are kept in this tab. Actions are paused." Partial: "3 of 12 drafts failed: E_VISION_INVALID." Speech map: "Automatic speech detection can miss quiet speech, music or effects. You remain responsible for checking placement." Sample: "Sample content. Cue text is labeled Sample. No account, no upload, nothing leaves your browser." Pre-alpha: "Pre-alpha. The studio is Planned."

## 17. Accessibility acceptance matrix (WCAG 2.2 AA)

Scope: the studio UI and the pages in the route table. This is a diagnostic list, not a conformance claim (REQ-A11Y-008). On 2026-11-12 every row was Specified in this spec and not tested, because the studio did not exist. Status note, added 2026-11-14 (DOC-74): `apps/booth` now has the pages listed in 04c section 1.3, and `evidence/a11y/README.md` records a Playwright run of 20 passed on 2026-11-14. The rows were not re-checked against those pages, so the Status column stays as written. "Verified by" names the check that must be run and logged in `evidence/` with tool, version, date and scope. A row marked Open names a gap that blocks it.

| SC | Level | Requirement in short | How this spec meets it | Verified by | Status |
|---|---|---|---|---|---|
| 1.1.1 | A | Text alternatives | Frame thumbnails have alt text from the shot description. Icons are decorative. The mark has the name "Ghost Narrator home" | axe, manual | Specified |
| 1.2.2 | A | Captions, prerecorded | Studio shows captions for the clip's dialogue when a track exists. The product does not yet produce them | Manual on the demo clip | Open: GAP-023 |
| 1.2.5 | AA | Audio description, prerecorded | The workflow this product supports. No claim of conformance for any video | Manual | Specified |
| 1.2.7 | AAA | Extended description | Supported through labeled pauses. Not claimed | Manual | Specified |
| 1.3.1 | A | Info and relationships | Landmarks, one h1, real lists, tables and fieldsets (04b) | axe, manual | Specified |
| 1.3.2 | A | Meaningful sequence | DOM order equals visual order. Timeline list follows the graphic | Manual | Specified |
| 1.3.3 | A | Sensory characteristics | No "the red one" or "on the right". Status is a word | Manual copy review | Specified |
| 1.3.4 | AA | Orientation | Both orientations at every size (04c section 6) | Manual | Specified |
| 1.3.5 | AA | Identify input purpose | Invite code and name fields carry autocomplete purposes where one applies | axe | Specified |
| 1.4.1 | A | Use of color | Every status has word plus icon or pattern (04a section 4.2) | Manual | Specified |
| 1.4.2 | A | Audio control | No autoplay with sound. Pause, volume and mute are always present | Manual | Specified |
| 1.4.3 | AA | Contrast, text | 4.5 to 1 in both themes for every listed pair (04a sections 4.3 to 4.5) | `npm run ui:contrast` plus computed styles | Specified |
| 1.4.4 | AA | Resize text | Usable at 200 percent. Unitless line heights | Manual | Specified |
| 1.4.5 | AA | Images of text | None. The wordmark is live text in the header | Manual | Specified |
| 1.4.10 | AA | Reflow | 320 CSS pixels, no two-direction scroll for main content | Manual | Specified |
| 1.4.11 | AA | Non-text contrast | 3 to 1 for boundaries, focus ring, lane outlines, rails (04a section 4.6) | Script plus computed styles | Specified |
| 1.4.12 | AA | Text spacing | Containers grow. No fixed heights on text | Manual with a spacing bookmarklet | Specified |
| 1.4.13 | AA | Content on hover or focus | Tooltips dismiss with Escape, stay while hovered, persist until blur | Manual | Specified |
| 2.1.1 | A | Keyboard | Every action has a button path. Timeline is pointer plus a list (04a section 13.4) | Manual keyboard pass | Specified |
| 2.1.2 | A | No keyboard trap | Dialogs trap focus by design and release on Escape and Close | Manual | Specified |
| 2.1.4 | A | Character key shortcuts | Active only in regions, off in text fields, can be turned off (S09) | Manual | Open: GAP-024 until a screen reader pass exists |
| 2.2.1 | A | Timing adjustable | Toasts pause on hover and focus and last 8 seconds or more. No session timer that cannot be extended without saving work | Manual | Specified |
| 2.2.2 | A | Pause, stop, hide | Loading pulse and line stop with reduced motion. Launch sweep plays once | Manual | Specified |
| 2.3.1 | A | Three flashes | Nothing flashes | Manual | Specified |
| 2.4.1 | A | Bypass blocks | Skip link first, landmarks | axe, manual | Specified |
| 2.4.2 | A | Page titled | Title per route (04c section 1.3) | Manual | Specified |
| 2.4.3 | A | Focus order | DOM order, no positive tabindex, dialog return | Manual | Specified |
| 2.4.4 | A | Link purpose | Link text names the destination. "Go to the first Unplaced cue" | Manual | Specified |
| 2.4.6 | AA | Headings and labels | Sentence case descriptive headings, visible labels | Manual | Specified |
| 2.4.7 | AA | Focus visible | 2px ring, 3 to 1 or better on every surface (04a section 11) | Manual | Specified |
| 2.4.11 | AA | Focus not obscured (minimum) | The sticky video and the compact action bar set a scroll padding equal to their height, so a focused element is never fully hidden behind them. The unpinned video while a field has focus removes the second case | Manual at 320 and 200 percent zoom | Specified |
| 2.5.1 | A | Pointer gestures | No path-based or multipoint gesture is required. No swipe decisions | Manual | Specified |
| 2.5.2 | A | Pointer cancellation | Actions fire on up event, not down | Manual | Specified |
| 2.5.3 | A | Label in name | Visible label text is in the accessible name | axe | Specified |
| 2.5.4 | A | Motion actuation | None used | Manual | Specified |
| 2.5.7 | AA | Dragging movements | Every drag has a form or button alternative: ruler (keys), preview (Alt plus arrows on the row), gap edit (form) | Manual | Specified |
| 2.5.8 | AA | Target size (minimum) | 24px everywhere, 44px on touch (04a section 12). Timeline hit areas padded to 24px | Manual, axe | Specified |
| 3.1.1 | A | Language of page | `lang` set to English on the root | axe | Specified |
| 3.2.1 | A | On focus | Focus never changes context | Manual | Specified |
| 3.2.2 | A | On input | Changing a filter or setting does not navigate. Settings apply in place | Manual | Specified |
| 3.2.3 | AA | Consistent navigation | Same header on every page | Manual | Specified |
| 3.2.4 | AA | Consistent identification | Same word and icon for the same function. Status words are fixed | Manual | Specified |
| 3.2.6 | A | Consistent help | The keyboard map link is in the footer and the palette on every page. The settings link is in the header on every page | Manual | Specified |
| 3.3.1 | A | Error identification | Error text names the field and the problem | Manual | Specified |
| 3.3.2 | A | Labels or instructions | Visible labels, help text linked | axe | Specified |
| 3.3.3 | AA | Error suggestion | Messages say what to do | Manual copy review | Specified |
| 3.3.4 | AA | Error prevention | Delete project names its contents. Approve all goes through the gate. Reject is reversible. Approve is not reversible in the lifecycle, so its button label is the deliberate step | Manual | Open: GAP-011 |
| 3.3.7 | A | Redundant entry | Typed cue text and the invite code are kept across failures and session expiry | Manual | Specified |
| 3.3.8 | AA | Accessible authentication (minimum) | No cognitive function test. Paste and password managers allowed | Manual | Specified |
| 4.1.2 | A | Name, role, value | Roles and states in 04b for every component | axe, manual with a screen reader | Specified |
| 4.1.3 | AA | Status messages | Polite and alert regions with a traffic budget (04b section 27) | Manual with a screen reader | Open: GAP-055 until tested |

Not claimed: AAA criteria except where the table says supported (1.2.7). Screen reader passes (tool and version) are required before any statement about screen reader use is made in copy, and none has been done (GAP-024). Automated tools find part of the problems. The keyboard pass and the screen reader pass are manual and are logged honestly.

## 18. Anti-patterns banned

Named, so reviewers can cite them. Any occurrence in a design or a build is a defect.

| Name | What it is | Why it is banned here |
|---|---|---|
| Purple gradient | Any violet or indigo gradient, in a hero, a button or an icon | The identity is one amber on warm neutrals (ADR 0009). Gradients are banned outright |
| Glass | Frosted panels, backdrop blur, translucent cards over imagery | No blur. Depth is surface steps and hairlines. Glass also lowers text contrast unpredictably |
| Emoji icons | Emoji as bullets, status or decoration | Breaks the style gate and the reading voice. Icons are the set in 04a section 3 |
| Generic hero | A centered headline, a gradient or stock image behind it, two buttons, a row of logos | Home is a left aligned statement of the claim and one action |
| Stock cards | Identical rounded cards with an icon in a circle and two lines | Content that is a list stays a list. Cards exist only for cue rows at compact width |
| Gratuitous shadows | Drop shadows to suggest elevation | No shadows at all (UD-002). Forced colors drops them anyway |
| Glow | Neon edges, outer glow on active items | The old lime identity. Retired by ADR 0009 |
| Pill everything | Fully rounded buttons, chips and inputs | Radius stops at 6px |
| Mascot ghost | A ghost character or silhouette as brand art | The mark is the gap mark (04a section 2) |
| Fake telemetry | Uptime meters, quota rings, certificates, seals | Only data that exists in the product appears |
| Lorem ipsum | Placeholder text or invented names | Sample content is the real public-domain clip, labeled Sample |
| Celebration | Confetti, trophies, animated checks, streaks | The only celebratory moment is the sentence "Ready to export." |
| Autoplay | Video or audio that starts without a press | No autoplay with sound, ever |
| Toast-only outcomes | A result shown only in a toast | Every outcome is also in the row or panel |
| Swipe decisions | Swipe to approve, reject or delete | A decision is a button press |
| Placeholder labels | A placeholder as the only label | Visible labels above fields |
| Color-only status | A tint or dot without a word | Words first (REQ-A11Y-003) |
| Hover-only controls | Actions that appear only on hover | Actions are rendered and reachable by keyboard |
| Dark pattern copy | "No thanks, I like inaccessible videos" and similar | Plain verbs, no guilt |
| Conformance claims | "WCAG compliant", "fully accessible", "passes" | The product supports a workflow and claims no conformance |

## 19. Acceptance checklist, screen by screen

Use with the matrix in section 17. Each box is pass or fail by observation, with the check method in parentheses. All boxes apply in both themes and at 320, 768, 1024 and 1440 pixels unless a line says otherwise. A box that cannot be checked because the screen does not exist stays unchecked.

### All screens

- [ ] Skip link is the first tab stop and works (manual).
- [ ] Header has Home, Demo, Projects, About, Settings; one h1; landmarks header, main, footer (axe).
- [ ] Focus moves to the h1 on route change; the title changes; one polite sentence names the page (manual).
- [ ] Every color pair in use is in 04a sections 4.3 to 4.6 (computed styles).
- [ ] No shadow, gradient, blur, glow, emoji, pill, or radius above 6px (visual review).
- [ ] Targets are 24px or more; 44px on touch (axe, manual).
- [ ] Reduced motion removes every transition and shows the substitutes in 04a section 10.4 (manual).
- [ ] Forced colors keeps focus, status words and the selected rail visible (manual).
- [ ] Six states exist and match 04c: empty, loading, error, success, partial, offline (manual).
- [ ] No dead end: every state has a Retry or a link out, and Escape or Back works (manual).
- [ ] Copy passes `npm run style:check` and the rules in section 16.1 (script, review).

### S00 Launch

- [ ] Does not appear under 300ms; never delays the shell; sweep plays once and is absent under reduced motion (manual).
- [ ] Theme is right on the first frame (manual, throttled network).
- [ ] After 4000ms it offers Reload; after 12000ms the error state offers Reload and the demo (manual, blocked network).

### S01 Home and S02 About

- [ ] Headline is the only display text; left aligned; no hero image or card grid (visual).
- [ ] The claim is word for word REQ-PRD-004; facts are labeled Verified or Assumption (review).
- [ ] The Planned list shows an owner for each item or the words "No owner yet" (review).

### S03 Demo

- [ ] Works with no sign-in and no network call to AWS (network panel).
- [ ] Hand-written content is labeled Sample (review).
- [ ] The 13 step path in 04c section 5.2 runs with the keyboard alone in under 3 minutes (timed manual run).
- [ ] "Reset the demo" restores the initial state and keeps focus (manual).
- [ ] An empty bundle shows the Empty state, not fake data (manual).

### S04 Projects

- [ ] Limits are visible before choosing a file; the same limits are enforced by the server (manual).
- [ ] Each upload failure in Journey 2 shows its message and a way forward (manual).
- [ ] Delete dialog names the contents; Cancel is the default focus; focus returns correctly on cancel and on success (manual).
- [ ] A project with failed deletion shows "Deletion incomplete" with Retry (manual).

### S05 Studio

- [ ] Layout matches 04a section 13.2 at each breakpoint; the video never shrinks below 480px at 1440 and up (visual).
- [ ] Cue list is one tab stop; Up, Down, Home, End, Page keys work; selection never advances by itself (manual).
- [ ] Review keys ignore key repeat and a second press within 400ms (manual).
- [ ] Each status shows badge word, icon and color; Rejected text stays readable (visual).
- [ ] Approve has no Undo in the toast; Reject toast says restoring returns to Draft (copy review).
- [ ] Unplaced rows show a reason sentence and the resolver offers options in scheduler order (manual).
- [ ] Gap editor works with the keyboard only; preview line states cues moved and Unplaced (manual).
- [ ] The text equivalent of the timeline is in the DOM and complete (manual).
- [ ] Timeline blocks are not tab stops; hit areas are 24px or more (axe, manual).
- [ ] Focus is never hidden behind the sticky video or action bar (manual at 320 and 200 percent zoom).
- [ ] Offline banner disables network actions with reasons and keeps typed text (manual).
- [ ] A stale write shows the conflict message and keeps the typed text (manual, two tabs).
- [ ] Live region traffic follows the budget in 04b section 27 (manual with a screen reader).

### S06 Listen mode

- [ ] Plays Approved and Extended cues only (manual).
- [ ] Audio starts only after a press; the gesture notice shows on touch devices (manual).
- [ ] Every control is a button with a visible word; letter keys are accelerators only (manual).
- [ ] Silent for screen readers unless "Announce cues as text" is on (manual with a screen reader).
- [ ] An audio failure pauses before the cue and offers Retry, Skip description or Play with text instead (manual, blocked audio request).
- [ ] Extended cue pauses the video and shows "Paused for 2.4 s" (manual).
- [ ] Exit returns focus to the current cue in the Studio (manual).

### S07 Export and S08 Audit log

- [ ] Export is disabled while any Approved cue is Unplaced, with reasons and links (manual).
- [ ] Partial export keeps the ready file downloadable (manual).
- [ ] The audio mix dialog states duration and cost with the Assumption label (review).
- [ ] No share-project control exists; the sharing text appears (review).
- [ ] The audit table has no edit or delete control, sorts by time only, shows local time with zone and UTC in the export (manual).

### S09 Settings and S10 Project settings

- [ ] Theme, density, reduce motion, single-key shortcuts and hints apply at once and persist on the device (manual).
- [ ] Reduce motion cannot turn off a system request (manual).
- [ ] Voice preview never autoplays; captions for the preview follow the switch (manual).
- [ ] Clear device data dialog works and returns focus (manual).
- [ ] No tolerance, budget or scheduler setting exists (review).
- [ ] The telemetry sentence is true at the time of release (review).
- [ ] Project settings warns about re-measure; partial failure shows the retry and keep options (manual).

### S11 to S13

- [ ] Not found links to Home, Demo and Projects and has a Go back button (manual).
- [ ] Error screen shows a correlation id, no stack trace, no file path, no raw model output (manual).
- [ ] Access needed keeps unsaved work, does not repeat the failed action, and allows paste in the code field (manual).

### Identity, tokens and logo

- [ ] No lime, Inter or JetBrains Mono remains anywhere (grep).
- [ ] `npm run tokens:check` and `npm run ui:contrast` pass after any token change (script).
- [ ] The gap mark files exist before any document says the product has a logo (review).
