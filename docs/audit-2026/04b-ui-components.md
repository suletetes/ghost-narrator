# UI design spec, part B: components

Part of the UI design specification. Tokens, grid and motion: [`04a-ui-tokens.md`](04a-ui-tokens.md). Screens, journeys and acceptance come in the files that follow in the index `04-ui-design-spec.md`.

Every component here has anatomy, variants and sizes, all states, responsive behavior, an ARIA role contract and a keyboard map. Values are tokens from part A. Section numbers cited as "A section n" refer to `04a-ui-tokens.md`. Gap ids refer to [`02-findings.md`](02-findings.md).

## 1. Universal state recipes

Every interactive component starts from these recipes and lists only its differences. A state that cannot exist for a component is listed as not applicable with the reason, never skipped.

| State | Recipe |
|---|---|
| Default | Surface step stated by the component. Text `--gn-text-primary` unless stated |
| Hover | Background moves one step up the surface ladder (surface 1 to 2, 2 to 3, 3 to 4) in `--gn-duration-fast`. Text color does not change. Pointer devices only; touch shows no hover |
| Focus-visible | 2px `--gn-focus-color` ring, 2px offset (A section 11). Nothing else changes |
| Active (pressed) | Background moves to the pressed step for the whole press, `--gn-duration-instant`. No scale, no shadow, no movement |
| Disabled | The control uses `aria-disabled` and stays in the tab order so its reason can be read. Text `--gn-text-disabled`, boundary `--gn-border`, no hover. A text reason sits beside it and is linked by `aria-describedby`. Activation is ignored |
| Loading | The label stays and gains the word "in progress" or the verb in progressive form ("Approving"). `aria-busy` is true. A 2px loading line runs along the bottom edge of the control in `--gn-text-secondary` (A section 10). The control ignores a second activation until the server answers |
| Error | 1px `--gn-danger` boundary, an error icon and a message in `--gn-danger` below or beside the control, linked by `aria-describedby`. `aria-invalid` is true for fields. The message says what happened and what to do |
| Selected | Background `--gn-surface-3`, 3px left rail in `--gn-text-primary`, and the state exposed to assistive technology (`aria-selected`, `aria-pressed`, `aria-checked` or `aria-current` as the role requires). A selected control never relies on the rail alone: the role state is exposed and, where a visible word fits, a word is added |

Minimum target sizes are in A section 12. A touch device raises every control to 44px.

## 2. Button

### Anatomy

Optional leading icon (16px), label (Plex Sans 600, 14px for secondary, ghost and destructive, 16px for primary), optional trailing shortcut hint (Plex Mono, 12px, `--gn-text-secondary`, hidden below 1024px and when single-key shortcuts are off). Padding 0 16px. Radius `--gn-radius-md`.

### Variants

| Variant | Use | Fill | Label | Boundary |
|---|---|---|---|---|
| Primary | One per view: Approve cue, Export WebVTT, Start analysis | `--gn-accent` | `--gn-on-accent` 8.43 dark, 5.44 light | none |
| Secondary | Edit, Extend, Restore to draft, Preview, Cancel | `--gn-surface-3` | `--gn-text-primary` | 1px `--gn-border-strong` |
| Destructive | Reject, Delete project and all its data | Transparent over the surface | `--gn-danger` | 1px `--gn-danger`. Never filled |
| Ghost | Toolbar, Show more, Close (with word) | Transparent | `--gn-text-primary` | none, until hover shows the surface 3 fill. Forced colors adds a border |

### Sizes

| Size | Height | Use |
|---|---|---|
| Large | 44px | Primary, Listen mode transport. Touch minimum |
| Medium | 36px | Secondary, destructive, ghost in comfortable density |
| Small | 28px | Toolbar buttons in inspector sections and table rows. Smallest allowed in comfortable density |
| Dense | 24px | Compact density only. Width at least 24px |

### States

| State | Primary | Secondary | Destructive | Ghost |
|---|---|---|---|---|
| Default | Fill `--gn-accent` | Surface 3, strong border | Danger text and border | Text only |
| Hover | `--gn-accent-hover`, label 9.96 dark, 6.54 light | Surface 4 | Fill `--gn-danger-bg` | Surface 3 |
| Focus-visible | Ring | Ring | Ring | Ring |
| Active | `--gn-accent-active`, label 6.69 dark, 8.14 light | Surface 4, border stays | Fill `--gn-danger-bg`, border stays | Surface 4 |
| Disabled | Surface 3 fill, `--gn-text-disabled` label, `--gn-border` edge, reason beside | Same | Same | Same |
| Loading | Label plus "in progress", loading line in `--gn-on-accent` at 60 percent | Loading line in `--gn-text-secondary` | Loading line in `--gn-danger` | Loading line in `--gn-text-secondary` |
| Error | Not applicable. A button does not own an error. The failing action shows an inline error next to it | Same | Same | Same |
| Selected | Not applicable for primary. Toggle buttons are a separate component (section 5, segmented control) | Toggle use: `aria-pressed` | Not applicable | Toggle use: `aria-pressed` |

### Responsive

At compact width a row of buttons wraps to two lines before it shrinks a button below its label width. A button label never truncates. In the bottom action bar (A section 13.2) the primary takes the full remaining width and secondary and destructive buttons sit at fixed 96px widths.

### ARIA and keyboard

A native button element. Name is the visible label. Enter and Space activate. A disabled button announces its reason because the reason is its description. A toggle button exposes `aria-pressed`. Shortcut hints are `aria-keyshortcuts` on the button, only when single-key shortcuts are on.

## 3. Icon button (Close and Disclosure only)

| Property | Value |
|---|---|
| Size | 28px square visible, 44px hit area on touch, 24px minimum |
| Content | One icon from A section 3, 16px |
| Name | "Close [thing]" or "Show more" / "Show less". The name is mandatory and appears as a tooltip on hover and focus |
| States | Default ghost. Hover surface 3. Focus-visible ring. Active surface 4. Disabled not allowed (a close control is never disabled). Loading not applicable. Error not applicable. Selected: Disclosure exposes `aria-expanded` and rotates the chevron 90 degrees in `--gn-duration-fast`; under reduced motion it swaps instantly |
| Keyboard | Enter and Space |

## 4. Status badge and result badge

### Anatomy

Icon (16px, `aria-hidden`), word (Plex Sans 600, 14px, sentence case), 1px boundary, padding 2px 8px, radius `--gn-radius-sm`, height 24px. A badge is a span with text, never an image. Words are exactly Draft, Approved, Rejected, Extended, Placed, Unplaced.

### Variants

| Badge | Icon | Text color | Fill | Boundary | Text on fill ratio, dark and light |
|---|---|---|---|---|---|
| Draft | Dashed circle | `--gn-text-secondary` | none | 1px dashed `--gn-text-secondary` | 8.46 and 8.50 on surface 0, 7.87 and 7.44 on surface 2 |
| Approved | Check | `--gn-success` | `--gn-success-bg` | 1px `--gn-success` | 6.33 and 5.13 |
| Rejected | Cross | `--gn-danger` | `--gn-danger-bg` | 1px `--gn-danger` | 5.28 and 4.87 |
| Extended | Pause bars | `--gn-extended` | `--gn-extended-bg` | 1px `--gn-extended` | 6.97 and 5.51 |
| Placed | Anchor | `--gn-success` | `--gn-success-bg` | 1px `--gn-success` | 6.33 and 5.13 |
| Unplaced | Warning triangle | `--gn-danger` | `--gn-danger-bg` | 1px `--gn-danger` | 5.28 and 4.87 |

### States

| State | Treatment |
|---|---|
| Default | As the variant table |
| Hover, active | Not applicable. A badge is not interactive |
| Focus-visible | Not applicable. It is not focusable. Its text is part of the row's name |
| Disabled | Not applicable |
| Loading | While the server answers, the badge is replaced by the word "Saving" in `--gn-text-secondary` with the loading line. The previous status returns if the save fails |
| Error | A failed save returns the previous badge and an inline error appears in the row (section 7) |
| Selected | Not applicable. A selected row changes the row, not the badge |

### Responsive and ARIA

At compact width the badge sits on the metadata line of the row, after the window times, and never wraps inside itself. Result badge sits beside the status badge, or under it when the width is under 360px. The text is read as part of the row description. The icon has no name.

## 5. Form controls

### Text field and text area

| Property | Value |
|---|---|
| Label | Visible, above the field, Plex Sans 600 at 14px. Never a placeholder |
| Field | Surface 3 fill, 1px `--gn-border-strong`, radius `--gn-radius-md`, 36px high (44px primary form input), padding 0 12px. Text area minimum 3 lines |
| Help | Below, 14px, `--gn-text-secondary`, linked by `aria-describedby` |
| Placeholder | `--gn-text-secondary` only (A section 4.7). Used for format examples, never instructions that matter |
| Count | Text area shows "n words, about s seconds" in Plex Mono 14px `--gn-text-secondary`, updated on pause in typing (400ms) and announced only on request (see live regions) |

| State | Treatment |
|---|---|
| Default | As above |
| Hover | Border stays, fill moves to surface 4 |
| Focus-visible | Ring plus the boundary stays strong. The ring is always shown for text entry |
| Active | Not applicable, typing is the state |
| Disabled | Fill surface 2, text `--gn-text-disabled`, reason below |
| Loading | A field that waits on validation shows "Checking" in the help line with the loading line under it |
| Error | 1px `--gn-danger` boundary, error icon and message under the field. First invalid field receives focus on submit |
| Selected | Not applicable. A focused field is already marked by the ring |

### Radio group, checkbox, switch, segmented control

| Control | Anatomy | Selected look | Keyboard |
|---|---|---|---|
| Radio group | Fieldset with legend, 20px ring with 10px dot, label right | Dot in `--gn-text-primary` plus the label weight 600 | Arrow keys move and select, Tab leaves the group |
| Checkbox | 20px square, 1px strong border, 2px radius, label right | Check icon in `--gn-text-primary` on surface 3 | Space toggles |
| Switch | 36 by 20 track, 16px square thumb, the word "On" or "Off" always shown right of the track | Track `--gn-success-bg` with success border for On, surface 3 for Off, thumb moves in `--gn-duration-fast` | Space toggles |
| Segmented control | Joined buttons 36px high, 1px strong border, 4px radius on the outer ends only | Selected segment: surface 3, rail replaced by a 2px bottom bar in `--gn-text-primary`, `aria-checked` | Left and Right move, Space selects |

Every one of these has hover (surface 4), focus-visible (ring), active (surface 4), disabled (reason in text), error (for a required group, a message under the legend), loading (not applicable, the choice applies at once or after Save), selected as above. Targets are at least 24px high and the label is part of the target.

Responsive: a segmented control with more than three segments becomes a radio group below 640px.

## 6. Cue row (the cue card)

The unit of the cue list. At compact width the same structure is rendered as a card with a hairline border and 12px padding. It is the same component, not a second one.

### Anatomy at 1024px and up (left to right)

| Part | Spec |
|---|---|
| Index | Plex Mono 14px, `--gn-text-secondary`, 40px column, the shot order. Read only. Shot id is in the description, not shown |
| Cue text | Plex Sans 17px, `--gn-text-primary`, clamped to three lines. "Show more" ghost small button when clamped |
| Meta line | Window `HH:MM:SS:FF to HH:MM:SS:FF` and duration `3.2 s` in Plex Mono 14px `--gn-text-secondary`. Draft only: "Confidence High, 0.91" |
| Reason line | Unplaced only: the scheduler reason sentence in `--gn-danger` with the warning icon, below the meta line |
| Status column | Status badge, result badge under it. 112px |
| Rails | Left rail when selected. Right 3px amber tally when the playhead is inside this cue's window |
| Flag | Marked-for-review shows the word "Marked" in a small ghost badge in `--gn-info` |

### States

| State | Treatment |
|---|---|
| Default | Surface 2, 1px `--gn-border` bottom hairline. Row height at least 56px, padding 12px 16px |
| Hover | Surface 3 |
| Focus-visible | Ring around the whole row. Focus moves with Up and Down and does not select |
| Active | Surface 4 while pressed |
| Disabled | Not applicable. A row can be read at all times. An action that does not apply is not rendered (ui.md section 5) |
| Loading | While an action is saving: the status column shows "Saving" with the loading line across the row's bottom edge. The row ignores new actions until the server answers (UD-009) |
| Error | A failed action leaves the last server status in place. A one-line inline error in `--gn-danger` with the code in Plex Mono and a Retry button appears under the meta line |
| Selected | Surface 3, 3px left rail `--gn-text-primary` (12.88 on surface 3 dark, 13.03 light), `aria-current="true"`, the inspector shows the same cue |
| Playing | 3px right tally `--gn-accent` (7.33 on surface 3 dark, 4.26 light) and the word "Now" in Plex Mono 12px at the end of the meta line. The word carries the state; the tally only supports it |
| Status variants | Draft: dashed badge, text full strength. Approved: success badge. Rejected: text `--gn-text-secondary`, a hairline strike is not used, badge states the status. Extended: extended badge and the line "Extended pause of 2.4 s". The text of a Rejected cue stays readable at 7.87 on surface 2 |
| Changed | A row whose window just changed shows the changed timecode on `--gn-info-bg` for 1000ms (static outline under reduced motion) |
| Conflict | A row whose save was refused because another tab changed it shows a danger inline message "Changed in another tab. Reload this cue." with a Reload button. See the conflict journey |

### Responsive

Below 640px the status column moves under the text, the row becomes a card, and the index sits in the card's first line with the badges. The meta line wraps. At least 64px high in touch mode.

### ARIA

The list is an ordered list. Each item contains one button that fills the row. The button name is the cue text. The description (`aria-describedby`) points to the meta line, the reason line and the badges, so a screen reader hears: cue text, then status, result, window, duration. The playing state adds "Now playing" to the description. The flag adds "Marked for review".

### Keyboard

The list is one tab stop (roving focus). Tab enters on the selected row, or the first row if none is selected. Up and Down move focus. Home and End go to the first and last row. Page Up and Page Down move ten rows. Enter selects and opens the inspector. Review keys act on the focused row (section 8.3). Key repeat is ignored for review keys, and a second review key within 400ms of the first is ignored. After any action the selection stays where it is and never advances (GAP-052).

## 7. Cue list and schedule summary

### Anatomy

Heading (H2 "Cues"), the status filter (segmented control: All, Draft, Approved, Rejected, Extended, Unplaced), a count line in `--gn-text-secondary` ("12 cues. 7 reviewed. 5 still Draft."), the list, an end-of-list line ("End of cues"). The schedule summary (section 14) sits above the list and is a separate component.

### States

| State | Treatment |
|---|---|
| Default | As anatomy |
| Hover, active | Per row |
| Focus-visible | Per row and per filter segment |
| Disabled | Filters whose count is 0 stay selectable and show "0". Selecting one shows the empty state |
| Loading | Skeleton rows (section 21) after 200ms. `aria-busy` true on the list |
| Error | Error panel in the list area: code, message, correlation id, Retry. Previously loaded rows stay visible beneath a banner when a refresh fails |
| Selected | The filter choice is exposed as `aria-checked`. The count line is announced politely on change, once, after 400ms of quiet |
| Empty | Empty state (section 20): "No cues in this view" with a button "Show all cues" when a filter is active |

### Virtualization

Above 200 rows the list renders a window of rows with a stable `aria-setsize` and `aria-posinset`. Find in page cannot see off-window rows, so the filter and the command palette search are the supported ways to find a cue.

## 8. Cue editor, inspector and approval controls

### 8.1 Inspector (review panel)

Position per A section 13.2. Contents top to bottom:

| Part | Spec |
|---|---|
| Header | H3 "Cue 4", status badge, result badge, "Approved by you at 14:32 WAT" for Approved and Extended, close ghost icon button below 1440px |
| Cue text | Rendered as text, 17px. "Edit" begins inline editing (8.2) |
| Frame | Source frame thumbnail with hairline, alt text from the shot description, 16:9, max 320px wide |
| Timing | Window, duration, gap used, pause length in Plex Mono 14px |
| Critic | List of findings, each with a category word (Length, Continuity, Speculation, Duplication) and a sentence. If the critic offered a shorter text: "Ask for a shorter version" secondary button |
| Provenance | Model id and prompt version, Plex Mono 14px, `--gn-text-secondary`. Visible, not hidden in a tooltip |
| Actions | Section 8.3 |
| Reason | If no action applies, one sentence saying why |

| State | Treatment |
|---|---|
| Default | Surface 2 panel, hairline left edge |
| Hover, active, focus-visible | Per contained control |
| Disabled | Not applicable at panel level |
| Loading | Skeleton of the final layout after 200ms |
| Error | Code, message, correlation id, Retry. The cue list is still usable |
| Selected | Panel shows the selected cue. With no selection the panel shows a one line prompt "Select a cue to review it" and the summary |
| Stale | If the server version differs, a banner "This cue changed. Reload to see the latest." with Reload |

### 8.2 Cue editor (inline edit)

| Property | Spec |
|---|---|
| Entry | Edit button, or `E` on the focused row. The cue text becomes a labeled text area in place. Focus moves into it |
| Anatomy | Label "Cue text" (visible), text area (minimum 3 lines, 17px), word count and estimated seconds, a warning line when the cue is Approved or Extended, Save and Cancel buttons |
| Warning line | "Saving returns this cue to Draft and re-measures it." in `--gn-info` on `--gn-info-bg` banner style, linked to the Save button by `aria-describedby` |
| Save | Ctrl or Cmd+Enter. Cancel: Escape. Undo and redo of typing: Ctrl or Cmd+Z and Shift+Z inside the field |
| Validation | Empty text: "Cue text cannot be empty." More than 20 words: "This is long for one cue. Split it or ask for a shorter version." as a warning, not an error (description guidelines: 5 to 20 words for a standard cue) |
| Local first | Typed text is kept locally. It survives a failed save and a dropped connection until Save succeeds or the user cancels |
| After save | The inspector shows the new Draft, a toast "Cue 4 saved as Draft" with a button "Undo text change", focus returns to the row |

| State | Treatment |
|---|---|
| Default | Text area on surface 3 with strong border |
| Hover, focus-visible, active | As text field |
| Disabled | While saving, the text area is read only, not disabled, and keeps its text |
| Loading | Save button shows "Saving" and the loading line |
| Error | Inline error under the text area with the code and Retry. The text stays |
| Selected | Not applicable |

### 8.3 Approval controls

The actions rendered for a cue depend on its status. Actions that do not apply are not rendered. Order is fixed so muscle memory holds.

| Cue status | Rendered, in order | Primary |
|---|---|---|
| Draft | Approve cue, Reject, Edit | Approve cue |
| Approved | Extend, Edit, Reject | none, the view's primary is the Export link when ready |
| Extended | Revert to standard, Edit, Reject | none |
| Rejected | Restore to draft | Restore to draft |

| Control | Key | Result | Confirmation | Reversal available |
|---|---|---|---|---|
| Approve cue | `A` | Approved, scheduled | None. Approval is the deliberate act and the button label is the gate | None in the lifecycle (GAP-011). Edit returns the cue to Draft by changing its text |
| Reject | `R` | Rejected | None | Restore to draft |
| Edit | `E` | Draft after a saved text change | The warning line above | Undo text change |
| Extend | `X` | Extended, pause scheduled | None | Revert to standard |
| Revert to standard | `A` | Approved | None | Extend |
| Restore to draft | `A` | Draft | None | Reject |

Rules:

1. The interface ships without an Un-approve action, because the lifecycle in `.kiro/specs/ghost-narrator/design.md` section 5 has none (GAP-011). Toasts after Approve say "Cue 4 approved" and offer no Undo. They offer "Edit cue", which opens the editor. The toast must not say Undo for a thing that cannot be undone.
2. If the owner adds an explicit Un-approve action (Approved or Extended to Draft, with its own audit action name), the change list is: a new row in the table above with key `U`, a toast action "Return to draft", an update to `ui.md` section 18, and new properties in the core tests. This spec does not assume it.
3. Reject has no dialog and no reason field, because `Decision` stores no reason (GAP-011). Its toast says "Cue 4 rejected" with a button "Restore to draft", which does what the lifecycle does: it returns the cue to Draft, not to its previous status. The toast says so in its description: "Restoring returns the cue to Draft."
4. Approve all in view (Shift+A) opens the review gate dialog (section 16.2).
5. Disabled variants appear only when an action exists but is blocked: Approve cue is disabled with the reason "Measuring the cue. Approve is available once the voice length is known." while a measurement is pending (GAP-009), and "Cue text is empty." for empty text.
6. The primary button is one per view (DESIGN.md).

States of the controls follow the Button component. The Approve button in loading shows "Approving" and the row shows "Saving". On success the panel header updates to "Approved by you at [time]" and the polite region says "Cue 4 approved. Placed at 00:00:12:10." On an illegal transition (`E_STATE_ILLEGAL_TRANSITION`) the message is "That action is not allowed for a cue that is [status]." and the row refreshes.

## 9. Extend and restore

| Aspect | Spec |
|---|---|
| Extend | Button "Extend" on an Approved cue. Marks it as a pause in playback. Before the action the inspector shows what will happen: "The video will pause for about 2.4 s while this cue plays." The seconds come from the measured duration minus the gap, never invented |
| Extended display | Extended badge, the line "Extended pause of 2.4 s" in the row and the inspector, a pause block on the Pause lane with the label "Pause" |
| Revert to standard | Secondary button on an Extended cue. Result: Approved. The line "Approved by you at [time]" returns |
| Restore to draft | Secondary button on a Rejected cue. Result: Draft. Text and confidence are unchanged. The previous Approved or Extended state is not restored (GAP-011) |
| Pause budget refusal | If extending would exceed a pause budget, the scheduler returns `pause-budget`. The cue becomes Unplaced with that reason. The interface shows the reason sentence and offers Edit and Ask for a shorter version |
| Playback of Extended cues | Open decision D-004 (GAP-026). The interface contract: Listen mode pauses the video, plays the cue, and resumes. Export writes the sidecar. The studio does not show the word "Extended" as playable in the exported player until the owner decides how the pause is delivered |

States: the buttons follow Button. Loading shows "Extending" or "Reverting". Error shows the code inline. Selected is not applicable.

## 10. Video player with transport

### Anatomy

| Part | Spec |
|---|---|
| Stage | 16:9 video element on `--gn-surface-0` in the dark theme tokens in both themes (A section 15.3). 1px `--gn-border-strong` edge in light |
| Current cue line | Under the stage, Plex Sans 17px `--gn-text-primary`: the cue text of the Approved or Extended cue whose window contains the playhead. Empty: "No description at this moment." |
| Control bar | Under the line, surface 1. Never over the picture |
| Transport | Back 5 s, Play or Pause (large, text and icon), Forward 5 s, Previous cue, Next cue, Previous shot, Next shot |
| Scrubber | Slider across the full width, 8px track, `--gn-playhead` thumb 2px wide by 24px, buffered range in `--gn-border-strong`, cue windows as ticks in `--gn-lane-cue` |
| Readout | `HH:MM:SS:FF / HH:MM:SS:FF` in Plex Mono 14px |
| Toggles | Captions (switch), Descriptions (switch, default On), Mute original audio (switch), each with On or Off word |
| Description audio | Preview of the spoken cue through speech synthesis or the Polly audio. Never autoplays with sound |

### States

| State | Treatment |
|---|---|
| Default | Paused at 0 or at the last position |
| Hover | Buttons per Button. Scrubber thumb gets a tooltip with the time under the pointer |
| Focus-visible | Ring on each control. The scrubber ring wraps the thumb |
| Active | Per Button. Dragging the scrubber shows the time in a tooltip and does not play audio |
| Disabled | Controls that need a loaded video are disabled with the reason "Video is loading" |
| Loading | The stage shows a surface 1 box with the words "Loading video" and the loading line. Controls are disabled |
| Error | Stage shows the code `E_NOT_FOUND` or a media error message, a Retry button and a link to the transcript. The cue text line keeps working |
| Selected | The Play button shows `aria-pressed` false and the label "Play". While playing, the label is "Pause" and the playing tally appears on the row |
| Buffering | The word "Buffering" appears in the readout line. Descriptions do not play until the video does. They never play ahead of the picture |
| Audio unavailable | A cue whose audio failed to load: playback pauses before its start, a banner reads "The voice for cue 4 could not be loaded. Playback is paused." with Retry and Skip description (GAP-025). Playback never skips a description silently |

### Keyboard

| Key | Where | Action |
|---|---|---|
| Space or `K` | Player region | Play or pause |
| `J`, `L` | Player region | Back or forward 5 seconds |
| Left, Right | Scrubber | 1 frame (100 ms when no frame rate is recorded). Shift: 1 second |
| Page Up, Page Down | Scrubber | 10 seconds |
| Home, End | Scrubber | Start, end |
| `[`, `]` | Player region | Previous or next shot (GAP-031) |
| `M` | Studio, Listen mode | Mute or unmute original audio |

Every key has a button equivalent. Letter keys are accelerators and work only inside the player region, never in text fields (GAP-024). A setting turns them off.

### ARIA

The scrubber is a slider with `aria-valuetext` equal to the timecode. The video has a visible name. The control bar is a toolbar. The current cue line is not a live region by default (UD-010). Captions and description tracks are selectable. A transcript of descriptions sits under the player in a disclosure.

### Responsive

Compact: the stage is sticky at the top (`--gn-z-sticky`), the control bar shows Play or Pause, Back 5 s, Forward 5 s and the scrubber, and a disclosure "More controls" holds the rest. The sticky stage unpins while a text field has focus, so the keyboard cannot hide the field. Expanded and up: the whole bar is shown.

## 11. Timeline and cue track

### Anatomy

| Part | Spec |
|---|---|
| Ruler | 24px, Plex Mono 12px labels in `--gn-text-secondary`, ticks every 1, 5, 10 or 30 seconds depending on zoom |
| Lanes | Four, 32px each, surface 1, hairline between. Lane name as a 12px uppercase micro-label at the left in a 96px column: SPEECH, READ-ALOUD, CUE, PAUSE |
| Blocks | Rectangle, 2px radius, 1px outline in the lane color, interior surface 2, lane pattern at 40 percent of the lane color. Patterns: Speech diagonal hatch, Read-aloud dots, Cue solid line along the top, Pause vertical bars |
| Gaps | Outlined spans in `--gn-info` with the bracket pair icon at both ends. Label "Gap" in a tooltip |
| Playhead | 2px `--gn-playhead` line with a 1px `--gn-surface-0` keyline on each side, a 12px square cap at the top, full height of the lanes |
| Zoom | Buttons "Zoom in", "Zoom out", "Fit clip" and the current factor. Steps 1x, 2x, 4x, 8x, 16x |
| Speech lane content | Spans from the speech map. No waveform amplitude is drawn, because the pipeline produces silence and speech spans, not peaks (core has no peak data). If the worker later supplies peaks, they are drawn as 1px lines in `--gn-lane-speech`, 24px high, inside the lane, and still carry the hatch |
| Text equivalent | Section 12 |

### States

| State | Treatment |
|---|---|
| Default | Fit clip at 1x, playhead at the video time |
| Hover | A block shows a tooltip: type, start, end, duration, status. The tooltip uses surface 4, strong border, 14px |
| Focus-visible | The ruler, the zoom buttons and the "Show as list" toggle take focus and show the ring. Blocks are not tab stops (A section 13.4) |
| Active | Dragging the ruler scrubs the video. Dragging a cue block previews its fit and restores on release (UD-017, preview only) |
| Disabled | Not applicable. The timeline is read only except the scrub |
| Loading | Skeleton lanes: four surface 3 bars at lane height after 200ms. The text equivalent is shown with its own loading state |
| Error | Lane area replaced by the error panel. The text equivalent stays |
| Selected | The block of the selected cue gets a 2px `--gn-text-primary` outline and a small "Selected" word in the tooltip and the text equivalent. It scrolls into view horizontally |
| Partial | Lanes with data show, a lane that failed shows "Speech map unavailable" with Retry. The scheduler result is labeled "Preview, speech map missing" |

### Fit feedback while previewing

During a drag preview or an Alt plus arrow preview on the focused row, a chip near the pointer or at the row end shows the result: Fits (check icon, `--gn-success` on `--gn-success-bg`), Extends by 1.2 s (pause bars, `--gn-extended`), No room (warning triangle, `--gn-danger`). All three carry icon and words. The chip is announced politely once per settled preview, not on every pixel of drag.

### Responsive

Below 768px the timeline graphic is hidden behind "Show timeline" and the text equivalent is the default. From 768px the graphic shows under the video with horizontal scroll at zoom above 1x.

### ARIA and keyboard

The graphic is `aria-hidden` and its content is the text equivalent. The ruler is a slider named "Playhead position". Ruler keys: Left and Right 1 frame, Shift 1 second, `[` and `]` shots, Home and End. Zoom keys: `+` and `-` when the timeline region has focus. The preview nudge is Alt plus Left or Right on a focused cue row, not on a block.

## 12. Timeline text equivalent

| Part | Spec |
|---|---|
| Element | An ordered list in time order: speech spans, read-aloud blocks, cues, pauses, gaps |
| Item text | "Speech, 00:00:08:00 to 00:00:12:09", "Cue 1, Approved, Placed, 00:00:12:10 to 00:00:15:05", "Cue 5, Approved, Unplaced, no gap near this shot" |
| Visibility | Always in the DOM, directly after the timeline in reading order. Visible by default below 768px. A toggle "Show as list" reveals it above that |
| States | Default, Hover (item shows surface 3), Focus-visible (items are links to the matching row), Disabled not applicable, Loading and Error as the timeline, Selected (selected cue item has the word "Selected"), Active (pressed surface 4) |
| Keyboard | Enter on an item selects the matching cue and moves focus to its row |

## 13. Collision indicator

Placed cues never collide with speech, other cues or read-aloud blocks, because the scheduler places them in gaps. Collisions appear in three situations: a preview that is not yet scheduled, an Unplaced cue, and a gap correction that makes a placed cue collide.

| Aspect | Spec |
|---|---|
| Anatomy | Warning triangle icon, the words "Overlaps speech by 0.8 s" (or "Overlaps cue 3", or "Overlaps read-aloud block"), the overlapped span in Plex Mono |
| Timeline | The overlapped span is outlined 1px `--gn-danger` on the lane, with the same words in the tooltip |
| Row | The reason line shows the sentence |
| Colors | `--gn-danger` on surface 2 5.67 dark, 5.23 light. On `--gn-danger-bg` 5.28 dark, 4.87 light |
| States | Default as described. Hover shows the tooltip. Focus-visible exists on the row link "Show where". Loading: "Recomputing" while the scheduler runs. Error: scheduler failure code inline. Selected: highlighted with the row. Disabled and Active are not applicable because it is a status, not a control |
| Announcement | Polite: "Cue 4 would overlap speech by 0.8 s. Not placed." |

## 14. Scheduler result panel (schedule summary and Unplaced resolver)

### Schedule summary

A status region above the cue list.

| Part | Spec |
|---|---|
| Counts | "12 cues. 9 Placed, 1 Extended, 2 Unplaced." |
| Progress | "7 of 12 cues reviewed. 5 are still Draft." with a 4px square-ended bar in `--gn-success`, track `--gn-border`. The bar is a visual of the sentence |
| Blocked | When any Approved cue is Unplaced: "Export is blocked until these are resolved." with a link "Go to the first Unplaced cue" |
| Ready | When every cue is Approved, Extended or Rejected and none is Unplaced: "Ready to export." and the Export link becomes the primary button. This is the only celebratory moment, and it is a sentence (ui.md 15.9) |

| State | Treatment |
|---|---|
| Default | Surface 1 bar, 48px high, text 14px |
| Hover, Active | Links per link style. The region is not a control |
| Focus-visible | The links only |
| Disabled | Not applicable |
| Loading | "Scheduling" with the loading line while the scheduler runs. The previous counts remain, marked "Preview" until the server result arrives |
| Error | "The schedule could not be updated." with the code and Retry. The last counts stay |
| Selected | Not applicable |
| Partial | "Preview, speech map missing" |

### Unplaced resolver

Opens when a link or the row's "Resolve" button is activated. It sits in the inspector as the first section for an Unplaced cue.

| Part | Spec |
|---|---|
| Reason | One of the four sentences in ui.md section 9 with the code in Plex Mono |
| Options, in scheduler order | "Ask for a shorter version" (creates a new Draft), "Extend" (only offered when it can fit the pause budget), "Edit text", "Correct speech map" (opens the gap editor) |
| Result | After any option the schedule re-runs. The result is announced, and the resolver closes if the cue is Placed |
| Fallback | If no option can place the cue, the resolver says so: "No option places this cue. Reject it, or edit the text." with Reject and Edit |

States follow Button for each option. Error: the option's inline error. Loading: "Scheduling". Selected: not applicable.

## 15. Gap editor

A speech map correction control (REQ-SPC-005, GAP-012). It is a form first, with pointer drag as an enhancement.

| Part | Spec |
|---|---|
| Banner | Always above the form, `--gn-info` banner: "Automatic speech detection can miss quiet speech, music or effects. You remain responsible for checking placement." (REQ-SPC-006) |
| List | Speech spans as a table: start, end, duration, Source (Detected or Edited), Actions (Edit, Remove) |
| Add | Button "Add speech span" opens the form with the playhead time as the start |
| Form | Start and End text fields (timecode, Plex Mono), Duration shown, buttons Save and Cancel. Nudge buttons "Earlier 1 frame", "Later 1 frame", "Earlier 1 s", "Later 1 s" on each field |
| Validation | End after start: "End must be after start." Inside the clip: "Time must be inside the clip, 0:00 to 2:41." Overlap with another span: offer to merge ("Merge with the span at 00:00:21:00") |
| Preview | Before Save, the form shows "If saved: 2 cues move, 1 becomes Unplaced." computed by the scheduler in the browser, labeled Preview |
| Save | Writes an audit record. Result announced: "Speech map updated. 2 cues moved. 1 cue Unplaced." |
| Undo | A toast "Speech span edited" with "Restore previous span", which writes a second correction. History is kept |
| Pointer drag | Optional: drag the ends of a speech block in the timeline of the editor view. Releasing opens the same form prefilled and does not save by itself |

| State | Treatment |
|---|---|
| Default | Table plus buttons |
| Hover, Active, Focus-visible | Per control |
| Disabled | Save disabled with the reason when a field is invalid |
| Loading | Save shows "Saving". The preview shows "Calculating" |
| Error | Field errors under fields. Server error `E_VALIDATION` shows at the top of the form |
| Selected | The span being edited has the selected rail |

Responsive: the form is a dialog below 768px and a section of the inspector above it.

## 16. Dialogs

### 16.1 Dialog (base)

| Part | Spec |
|---|---|
| Anatomy | Scrim, surface 4 container with 1px strong border and `--gn-radius-lg`, title (H3), description, content, footer with buttons right aligned. Width 480px, 640px for forms with tables, full width minus 32px below 640px |
| Behavior | Opens focused on the first field, or on the dialog title if there is none. Traps focus. Escape closes. Closing returns focus to the opener. Background content is inert |
| Position | Centered on the viewport at 640px and up. At compact it docks to the bottom as a sheet with 16px side margin, radius only on the top corners |
| Footer | Primary on the right, secondary left of it. Destructive buttons are never the default focus |

| State | Treatment |
|---|---|
| Default | Open |
| Hover, Active, Focus-visible | Per control |
| Disabled | A confirm button disabled with the reason until the required step is done |
| Loading | Confirm button "in progress", the dialog stays open, Escape and Cancel are available except during a request that cannot be cancelled, where Cancel is disabled with "Wait for this to finish" |
| Error | Inline error at the top of the content with code and message, role alert. The dialog stays open |
| Selected | Not applicable |

### 16.2 Review gate dialog (Approve all in view)

Title: "Approve all Draft cues in view". Description: "You are approving 8 Draft cues. Each approval is recorded under your name." Content: the list of cues (index, text, confidence) in a scroll region with a count, cues that fail a guard are listed separately as "Skipped" with the reason. Footer: "Cancel" and the primary "Approve 8 cues". The primary button is never the initial focus; the title is. No checkbox. Result: one approve per cue, a result dialog state "Approved 7, skipped 1" with a list of skipped cues and a button "Go to first skipped cue". If the server fails midway: "Approved 5 of 8. 3 not approved: [code]." with Retry for the remaining cues.

### 16.3 Destructive dialog (Delete project)

Title: "Delete this project". Content: what is removed (video, frames, cues and audit records), the project name in Plex Mono, the retention note, a sentence "This cannot be undone." Footer: Cancel (default focus) and the destructive button "Delete project and all its data". No typed confirmation (ui.md decides this, GAP-029). On success: focus moves to the Projects page heading, the polite region says "Project deleted." If deletion partly fails: "Part of the project could not be removed: [code]. Try again." with Retry; the project is shown as "Deletion incomplete" in the list.

## 17. Toast

| Property | Spec |
|---|---|
| Position | Bottom center at compact, bottom left at 1024px and up, 16px from edges, above the compact action bar |
| Anatomy | Surface 4, strong border, `--gn-radius-md`, text 14px, an optional button, a Close icon button |
| Duration | 8 seconds minimum. Pauses on hover and on focus within. A toast that holds an action stays until closed or until the next toast replaces it |
| Count | One at a time. A new toast replaces the old one, and the replaced message stays in the polite log region for a screen reader |
| Content | Past tense, short: "Cue 4 approved", "Cue 4 rejected. Restoring returns the cue to Draft." |
| Errors | Never a toast. Errors are inline and in the assertive region |
| Never | The only record of an outcome. Every outcome is also visible in the row or panel |

| State | Treatment |
|---|---|
| Default | Visible |
| Hover | Timer pauses, surface 4 stays |
| Focus-visible | Ring on the toast's buttons |
| Active | Per Button |
| Disabled | Not applicable |
| Loading | Not applicable. Progress belongs to the control |
| Error | Not applicable by rule |
| Selected | Not applicable |

Motion per A section 10.3. ARIA: container is a polite status region. Buttons are real buttons. Contrast: text 11.78 dark and 17.33 light on surface 4.

## 18. Banner

| Property | Spec |
|---|---|
| Variants | Information (`--gn-info`), Success (`--gn-success`), Warning-by-extension (`--gn-extended`), Error (`--gn-danger`) |
| Anatomy | Meaning fill, 1px meaning border, `--gn-radius-md`, icon, title (14px, weight 600), body (14px, `--gn-text-primary`), optional actions, optional Close |
| Text colors | Title and icon in the meaning color. Body in `--gn-text-primary` (12.05 to 13.13 dark, 13.32 to 14.02 light on the tints) |
| Placement | Inline in the region it describes. Page-level banners sit under the header, one at a time, stacked max two |
| Persistence | Information banners are dismissible and the dismissal is stored on the device. Error banners are not dismissible until the condition clears |
| Announcement | Information and success: polite. Error: assertive, once, when it appears |
| Examples | Partial: "3 of 12 drafts failed: E_VISION_INVALID" with "Retry failed drafts". Offline: "You are offline. Your edits are kept in this tab. Actions are paused." |

| State | Treatment |
|---|---|
| Default | As above |
| Hover, Active, Focus-visible | Per its buttons |
| Disabled | Not applicable |
| Loading | A retry action in the banner shows "Retrying" |
| Error | A retry that fails updates the banner with the new code |
| Selected | Not applicable |

## 19. Command palette and keyboard map

### Palette

Dialog on surface 4 (`--gn-z-palette`), 560px wide, search field, listbox of commands with the shortcut in Plex Mono at the right. Filters by words. Commands not allowed for the selected cue are not listed. Result count announced politely. Arrow keys move, Enter runs, Escape closes and focus returns. State table: Default open; Hover surface 3 on an option; Focus-visible ring on the search field and the active option is marked by the surface 3 fill plus `aria-selected`; Active surface 4; Disabled commands are not listed; Loading "Searching" is never shown because filtering is local; Error not applicable; Selected the active option. Empty result: "No command matches 'xyz'. Try a verb such as approve, play or export."

### Keyboard map

Opens with `?` as a dialog listing every shortcut by region, with a switch "Single-key shortcuts" at the top. The list is a table (Key, Where, Action). The map in `ui.md` section 16 is the content, plus one row that this spec adds: `A` on a Rejected cue restores it to Draft (GAP-052). `Alt` plus arrows previews on the focused row, not on a timeline block.

## 20. Empty states

Pattern: a heading in Newsreader 400 at 44px (only here and on Home), one sentence in Plex Sans 16px `--gn-text-secondary`, one primary or secondary action, max width 32ch. No illustration, no icon tile.

| Place | Heading | Sentence | Action |
|---|---|---|---|
| Projects, none | "No projects yet" | "A project holds one clip, its drafts and your decisions. Start with the sample clip." | Primary "Open the sample clip", secondary "Upload a video" |
| Cue list during analysis | "Drafts are on the way" | "Stage 5 of 7, Drafts, running for 14 s." | none |
| Cue list after analysis, none | "No drafts were produced" | "The stages below show what failed." | "Retry failed stages" |
| Cue list, filter hides all | "No cues in this view" | "Change the filter to see the other cues." | "Show all cues" |
| Audit log, none | "No decisions yet" | "Approvals, rejections and edits appear here." | "Go to the studio" |
| Listen mode, no Approved cue | "Nothing to listen to yet" | "Listen mode plays Approved and Extended cues. This project has none." | "Back to the studio" |
| Export, no approved cue | "Nothing to export yet" | "Export needs at least one Approved or Extended cue." | "Back to the studio" |

States: the action button follows Button. Empty states are static, so hover, focus and active apply to the action only. Loading, error and selected are not applicable: an empty state is shown only after a successful load.

## 21. Skeletons

| Property | Spec |
|---|---|
| Rule | Shown only when an operation takes longer than 200ms (UD-019). Matches the final layout so nothing jumps |
| Look | Blocks in `--gn-surface-3` on surface 1 or 2, `--gn-radius-sm`, no shimmer, no gradient. Opacity pulse 1 to 0.6 over 1200ms, static at 0.8 under reduced motion |
| Contrast | Decorative. Never carries information alone. A visible word "Loading cues" sits in the region and `aria-busy` is true |
| Variants | Cue rows (5 rows at row height), inspector (title, 3 text lines, frame box), timeline (4 lane bars), table (6 rows), player (stage box) |
| Never | A full-screen spinner |

## 22. Stage list (analysis)

| Part | Spec |
|---|---|
| Anatomy | Ordered list of seven stages (Probe, Shots, Title cards, Speech map, Drafts, Critic, Schedule), each with the stage name, state word (Waiting, Running, Done, Failed), elapsed time in Plex Mono, and for Failed the code and a sentence |
| Measure stage | The measure step (voice length measurement) is not in the seven stages in `ui.md`. This is a contradiction in the sources (GAP-020). Until it is resolved, the Schedule stage row reads "Schedule, including voice length" |
| Current | `aria-current="step"` on the running stage. The text "Stage 3 of 7, Title cards, running for 14 s" is shown under the list |
| No percentages | The worker reports stages, not fractions. No percentage bar |

| State | Treatment |
|---|---|
| Default | Waiting stages in `--gn-text-secondary` |
| Hover | Not applicable |
| Focus-visible | Retry buttons only |
| Disabled | Retry disabled while running, reason "Stage is running" |
| Loading | Running stage shows the loading line under its row |
| Error | Failed stage: danger badge "Failed", code, sentence, Retry if the taxonomy allows |
| Selected | The current stage has the rail and `aria-current="step"` |

Analysis cannot be cancelled in the current spec (GAP-028). The interface shows no Cancel button. Leaving the page does not stop the run, and the page says so: "Analysis keeps running if you leave."

## 23. Upload panel and demo clip picker

| Part | Spec |
|---|---|
| Limits | Stated before choosing a file: "Up to 300 seconds and 500 MB. MP4 or WebM." (values from configuration, REQ-ING-003). The text comes from configuration, never typed into the component |
| File input | A visible button "Choose a video" plus drop zone with a dashed 1px boundary and the text "or drop a file here". The drop zone is not the only path |
| Selected file | Name as escaped text, size and duration if known, "Remove" ghost button |
| Progress | Bytes sent and total, in Plex Mono: "412.6 of 480.0 MB". A button "Cancel upload" is available during upload |
| Picker | Radio group of published clips: title, duration, license, provenance link. Hidden when one clip exists in `/demo` |
| Actions | Primary "Start analysis" after the upload completes or a clip is chosen |

| State | Treatment |
|---|---|
| Default | Limits and the button |
| Hover | Drop zone surface 3 |
| Focus-visible | Ring on the button and the zone |
| Active | Dragging a file over the zone: solid 1px `--gn-text-primary` boundary and the words "Release to choose this file" |
| Disabled | Start analysis disabled with the reason "Choose a video first." |
| Loading | Progress as above. Choose button is disabled with "Upload in progress" |
| Error | Code inline: `E_INGEST_TOO_LARGE`, `E_INGEST_UNSUPPORTED`. Interrupted upload: "The upload stopped at 61 percent. Choose the file again to restart it." with the button. Expired upload URL: same sentence, because the upload restarts from the start |
| Selected | The chosen clip or file shows the selected rail |

## 24. Export panel and export dialog

### Export panel (page)

Lists deliverables as rows: WebVTT descriptions file, Sidecar JSON for Extended cues (only when Extended cues exist), Audio mix (optional). Each row has the name, what it contains, size when known, and its button. Above them: counts ("9 Placed, 1 Extended, 0 Unplaced, 2 Rejected, 0 Draft"). Below them: the playback explainer ("Browsers do not natively play description tracks (W3C technique H96). Use the studio player or the fallback.") with a link.

### Export dialog (from the Studio "Export" link or the panel buttons)

A confirmation dialog for the audio mix only, because it costs time and money: title "Create the audio mix", description "This renders the original audio with the descriptions mixed in. It takes about [n] minutes and uses Polly Neural. Cost: [value], Assumption, see docs/COST.md." Buttons Cancel and "Create audio mix". The WebVTT and sidecar exports are immediate downloads without a dialog. The cost value is rendered from configuration and labeled Assumption until measured (GAP-007).

| State | Treatment |
|---|---|
| Default | Rows with buttons |
| Hover, Active, Focus-visible | Per Button |
| Disabled | Export WebVTT is disabled while any Approved cue is Unplaced: reason "Export is blocked until 2 cues are placed." and a list of the Unplaced cues as links (REQ-EXP-003). Also disabled with zero Approved and Extended cues: "Nothing to export yet." |
| Loading | Button "Exporting" with the loading line. Mix: a stage line "Rendering audio" with elapsed time (no percentage) |
| Error | `E_EXPORT_BLOCKED` lists the cues. `E_POLLY` offers Retry. Partial: "WebVTT is ready. The audio mix failed: E_POLLY." with the WebVTT download still available |
| Selected | Not applicable. After success the row shows "Ready" with the file name, size and a Download button |
| Success | A polite announcement "WebVTT exported. 11 cues." and the row state "Ready" |

## 25. Proof counter

Footer text in Plex Mono 14px `--gn-text-secondary`. It reads from a recorded run in `evidence/pbt/` only: "Property tests: 1,000 runs, last recorded 2026-12-01" with a link to the evidence file, or "Property tests: not run yet" (UD-018). It never animates, never rounds up, and never appears on a page that is not the studio footer or the About page. States: Default; Hover and Focus-visible apply to the link only; Active is the link's; Disabled, Loading, Error: if the record cannot be read the text reads "Property tests: record unavailable" (never a number); Selected is not applicable.

## 26. Header, navigation, breadcrumb, tooltip, table

### Header and navigation

Header landmark, 56px, surface 1, hairline bottom. Left: mark and wordmark linking to Home. Center: primary navigation (Home, Demo, Projects, About). Right: Settings link with the word, and at the studio a project switcher. At compact width the navigation collapses behind a button "Menu" (word, not an icon) that opens a full-width sheet listing the links, Settings and Keyboard shortcuts. The current item has `aria-current="page"` and a 2px bottom bar in `--gn-text-primary`. Project navigation inside `/app/[projectId]` lists Studio, Export, Audit log, with a breadcrumb "Projects / Nosferatu clip" (separator is a slash character in the markup between list items, and the last item is not a link).

| State | Treatment |
|---|---|
| Default | Links in `--gn-text-secondary` weight 400 |
| Hover | Text `--gn-text-primary`, surface 3 fill |
| Focus-visible | Ring |
| Active | Surface 4 |
| Disabled | Not applicable. A link that cannot be followed is not rendered |
| Loading | Not applicable. The page's own loading state applies |
| Error | Not applicable |
| Selected | `aria-current="page"` with the bottom bar and weight 600 |

### Tooltip

Surface 4, strong border, 14px, 8px by 4px padding, max width 240px, `--gn-radius-md`. Opens 500ms after hover and immediately on keyboard focus. Closes on Escape, blur or pointer leave. Never holds essential information or an action. Name for icon buttons only.

### Table (audit log)

Real table element. Header row uses the micro-label style (uppercase, 12px, 600, +0.06em) in `--gn-text-secondary`. Columns: Time, Actor, Action, Cue, From, To. Row height 40px comfortable, 32px compact. Sort by time only, a button in the header cell with `aria-sort`. No edit or delete controls. At compact width the table becomes a definition list per record: the header words become labels. States: Default; Hover surface 3; Focus-visible on the sort button and any cue link; Active surface 4; Disabled not applicable; Loading skeleton rows; Error with code and Retry; Selected not applicable; Empty state in section 20.

## 27. Live regions host

Two hosts in the layout: a polite status region and an assertive alert region, both visually hidden. Budget (GAP-055):

1. One announcement per user action. Several results of the same action merge into one sentence: "Cue 4 approved. Placed at 00:00:12:10. 6 of 12 reviewed."
2. Stage changes announce at most once per 5 seconds, merged ("Shots done, 14 shots. Title cards running.").
3. Filter count announces once, 400ms after the last change.
4. Typing never announces. Word count announces only on request.
5. Errors use the alert region and replace anything pending in the status region.
6. Toast text is not announced twice: the toast is the visual, and the status region carries the sentence.
7. Listen mode is silent by default (UD-010). Its option "Announce cues as text" feeds the status region.
8. The order of priority when several are queued: alert, action result, stage change, filter count, review progress.
