# UI design specification: index

Part 4 of the 2026 audit. It is an imperative handoff for a design and implementation agent. It tells you what to build and with which values. It contains no implementation code. Gap ids (GAP-nnn) refer to [`02-findings.md`](02-findings.md). The surface comparison it relies on is [`03-cross-platform-consistency.md`](03-cross-platform-consistency.md).

**Citation note on removed files:** Paths under `ghost-narrator-ui/` in the source table and the fidelity note below describe the 2026-11-12 repository. That folder was later removed, so those paths are historical and not readable sources. The current source for visual identity is `docs/adr/0009-visual-identity.md` with the `--gn-*` tokens in `tokens.css` at the repository root. This document and parts `04a` to `04d` are the current UI design spec. `ghost-narrator-ui/STITCH_PROMPT.md` was a Stitch screen prompt pack and has no replacement in the repository; it was removed with the `stitch_ghostnarrator/` export folder.

The specification is split into four parts so that each can be reviewed alone.

| Part | File | Contents |
|---|---|---|
| A | [`04a-ui-tokens.md`](04a-ui-tokens.md) | Logo and app icon rules, icon rules, color roles for dark and light with computed contrast, allowed and banned pairs, type scale, time formats, spacing, radius, elevation, z-index, motion and reduced-motion substitutions, focus ring, density modes, grid and breakpoints, native token inheritance, dark mode, token commit checklist |
| B | [`04b-ui-components.md`](04b-ui-components.md) | Universal state recipes, then each component or group, each with anatomy, variants, sizes, states, responsive behavior, ARIA contract and keyboard map: button, status badge, form controls, cue row, cue list, inspector, cue editor, approval controls, extend and restore, video player, timeline, text equivalent, collision indicator, scheduler result panel, gap editor, dialogs, toast, banner, palette, empty states, skeletons, stage list, upload, export, proof counter, navigation, live regions |
| C | [`04c-ui-screens.md`](04c-ui-screens.md) | Information architecture, sitemap, route table, dead end rules, navigation attributes, launch screen, every screen with layout and six states, settings, demo and judge path, responsive and mobile treatment |
| D | [`04d-ui-journeys-and-acceptance.md`](04d-ui-journeys-and-acceptance.md) | Fourteen journeys step by step, copy rules and microcopy, WCAG 2.2 AA matrix, banned anti-patterns, screen by screen acceptance checklist |

Read this index first, then A, B, C and D in order. When two parts disagree, the part nearer the front wins and the disagreement is a defect to report.

## 1. Design intent and direction

### 1.1 What the design must feel like

The product is an editing suite after dark. A describer reads many short lines against timecodes for hours, and a blind reviewer checks the result by ear. Both need a screen that is calm, dense and predictable. The direction comes from four existing sources and this spec keeps all of them:

| Source | What it fixes |
|---|---|
| `docs/adr/0009-visual-identity.md` | Warm near-black and paper-white themes, one amber accent, meaning colors with one job each, Plex Sans, Plex Mono, Newsreader for display only, hairlines instead of shadows, radius of 6px at most, a 4px grid, no gradient, glow, blur, emoji or decorative icons |
| `ghost-narrator-ui/DESIGN.md` | The principles (text first, one accent, scarce meaning colors, hairlines, small radius, dense but calm, quiet motion, plain wording), the token tables, the contrast record |
| `ghost-narrator-ui/STITCH_PROMPT.md` | A prompt pack for 15 screens, a master prompt, iteration prompts and a QA checklist |
| `ghost-narrator-ui/ui.md` | Routes, components, flows, copy, the keyboard map, the cue state machine, sample content, and the decision log UD-001 to UD-021 |

### 1.2 What this spec adds to that direction

The existing documents define a palette and rules. They do not define a signature. This spec adds five opinionated ideas that make the product recognizable without breaking the rules above.

1. **The timecode is a typographic object.** Hours, minutes and seconds in primary text, the frame or millisecond field in secondary text, Plex Mono with tabular numerals, always. A column of timecodes should read like a console, and it must not jitter while the playhead moves (04a section 5.4).
2. **The gap mark.** The product symbol is the Gap icon from the timeline vocabulary plus the playhead line: a description fits in a gap. It is the only brand shape, and amber sits only on the playhead (04a section 2).
3. **Two rails, two meanings.** A selected row carries a 3px left rail in primary text color. The row under the playhead carries a 3px right tally in amber and the word "Now". Selection and playback are never confused, and neither depends on color alone (04b section 6).
4. **Nothing sits on the picture.** The player stage is always dark, its controls sit under the picture, and no caption or control overlays the footage. This removes the need for any scrim gradient (04a section 15.3).
5. **Sentences are the celebration.** The only moment of reward is the sentence "Ready to export." There is no confetti, no animated check, no streak (04b section 14, 04d section 18).

### 1.3 Fidelity: no Stitch exports exist

Status: true on 2026-11-12. Since then `stitch_ghostnarrator/` has been added. It holds 15 exported screen folders (`s01_landing` to `s15_mobile_review`), each with a `code.html`, plus a copy of the prompt pack. This part does not review those exports.

Facts. No Google Stitch export of any kind exists in the repository: no `code.html`, no screenshot, no CSS and no per-screen folder. The only Stitch-related material is the written prompt pack `ghost-narrator-ui/STITCH_PROMPT.md`, plus `DESIGN.md`, `tokens.css` and `ui.md` it points to. Nothing was generated from the prompts and nothing here claims it was. Fidelity of this spec is therefore to the written prompts and tokens, not to a rendered design. The first drawn screens will come from whoever implements this spec, and the acceptance checklist in 04d section 19 is how they are judged.

### 1.4 Where the written Stitch material is weak

Each row is a place where the prompt pack or the older documents would produce a wrong screen. The right-hand column says where this spec corrects it.

| Weakness | Evidence | Correction |
|---|---|---|
| The prompts promise Undo on Approve, a reject reason dialog, a Rename action, Cancel analysis and an offline "saved on this device" message, none of which the lifecycle or the requirements allow | GAP-011, GAP-029, GAP-028 | 04b section 8.3 removes Undo from Approve and the reason dialog. 04c states no Cancel analysis and no offline capability claim |
| The prompts add settings (tolerance, budgets, shortcut and motion tabs) and Standard voices that conflict with REQ-STU-012 and the Neural cost basis | GAP-030 | 04c section 4.9 splits device settings from project settings and lists what is not in settings |
| Selected rows use an amber bar, Newsreader appears on About and the Listen caption, uppercase labels appear once per region. All three break ADR 0009 | GAP-049 | 04a sections 5 and 7 and 04b section 6: primary-color rail, serif on Home and empty states only, uppercase in three places |
| The gap editor and the drag moment are one paragraph, with no keyboard path, yet the demo depends on them | GAP-012 | 04b section 15: a form first control with validation, preview, audit record and undo |
| Timeline blocks are focusable controls as small as 7 pixels | GAP-027 | 04a section 13.4: blocks are pointer only with 24px hit areas, the list is the keyboard path |
| Three regions at 1280 pixels leave 368 pixels for the video | Arithmetic in 04a section 13.1 | Three regions start at 1440 |
| Placeholder text as tertiary on surface 3 fails 4.5 in the light theme (4.46) | Computed in 04a section 4.7 | Placeholders use secondary text |
| The status badge word is a 12 pixel micro-label in places, but a badge word is essential information | `DESIGN.md` section 4 rule against sub-14 pixel essential text | 04a section 5.4 rule 2 |
| No states for conflict, expiry, audio failure, partial export, interrupted upload, listen with zero cues | GAP-028, GAP-025 | 04c states for every screen and 04d journeys 9, 12, 13 |
| Single-key shortcuts and Listen mode letters are untested against screen readers | GAP-024 | Every shortcut has a button; letters are accelerators only |
| The prompts do not define time zone or frame rate behavior | GAP-054, GAP-021 | 04a section 5.5 |
| Live region traffic is unbounded | GAP-055 | 04b section 27 budget |
| No launch screen, no settings page, no browser matrix, no responsive device rules | GAP-044, GAP-033 | 04c sections 3, 4.9 and 6 |

## 2. Requirement coverage

Where each requested item is specified. Every item is complete in the file named.

| Item | Where |
|---|---|
| Design intent and direction, no Stitch exports statement, weaknesses | This file, section 1 |
| Logo and app icon rules, no invented asset | 04a section 2 |
| Color roles for dark and light with contrast and allowed pairs | 04a section 4 |
| Type scale, families, weights, line heights, tracking, numeric rules | 04a section 5 |
| Spacing scale, radii, borders, elevation, z-index | 04a sections 6 to 9 |
| Motion durations, easing, reduced-motion substitutions | 04a section 10 |
| Focus ring spec | 04a section 11 |
| Density modes | 04a section 12 |
| Grid and breakpoints with column, gutter and margin values | 04a section 13 |
| Information architecture, sitemap, route table, zero dead ends | 04c section 1 |
| Per screen entry, exit, back, escape, keyboard route | 04c section 1.5 |
| Empty, loading, error, success, partial, offline for every screen | 04c sections 3 and 4 |
| Splash and launch screen with reduced motion and duration cap | 04c section 3 |
| Settings: appearance, motion, density, caption of audio preview, shortcuts, data and privacy, account, about | 04c section 4.9 |
| Dark mode | 04a section 15 |
| Every component, all states, responsive, ARIA, keyboard | 04b |
| User journeys: first run, upload, draft, review, approve, extend, reject, conflict, export, share, error recovery, session expiry | 04d sections 2 to 14 |
| Copy rules and microcopy tables | 04d section 16 |
| WCAG 2.2 AA acceptance matrix | 04d section 17 |
| Named anti-patterns list | 04d section 18 |
| Demo mode and judge path | 04c section 5 |
| Screen by screen acceptance checklist | 04d section 19 |
| Mobile treatment | This file section 5, 04a section 14, 04c section 6 |

## 3. Decisions ledger: what this spec changes

No file other than the audit documents is edited by this work. Each change below says what it replaces, why, and what a later commit must do. "Sync" means `ghost-narrator-ui/tokens.css` is edited first and `npm run tokens:sync` then copies it to `apps/booth/app/tokens.css`, and `npm run tokens:check` stays green.

### 3.1 Token changes

| Change | Replaces | Why | Sync needed |
|---|---|---|---|
| No color value changes | none | All 44 hex values pass. Adding color tokens requires new contrast pairs and the palette already covers every role | none |
| New tokens: `--gn-space-0-5` 2px, `--gn-space-20` 80px, `--gn-row-height-compact` 40px, `--gn-timeline-lane-height` 32px, `--gn-timeline-block-min` 24px, `--gn-duration-splash` 480ms, `--gn-ease-exit` (0.4, 0, 1, 1), `--gn-z-splash` 100, `--gn-z-skip` 110 | Missing values for density, the timeline, the launch screen, exits and layers | Components need them and a hardcoded value is a defect | Yes: add to the source, sync to Booth |
| Forced colors block moves after the base focus rule | Order in `tokens.css` lines 243 to 254 | The documented behavior depends on cascade order (GAP-047) | Yes |
| Placeholder text uses `--gn-text-secondary` | `--gn-text-tertiary` for placeholders in DESIGN.md | Tertiary on surface 3 is 4.46 in the light theme, which fails 4.5 (04a section 4.7) | No token change, DESIGN.md wording |
| Contrast gate gains the pairs in 04a section 4.8 | 58 declared pairs | Meaning colors on surfaces 3 and 4, text on meaning backgrounds, strong border on surface 4 are used but not checked (GAP-045) | `scripts/check-contrast.mjs` and the DESIGN.md block |
| Breakpoints: 320, 640, 1024, 1440, 1920 | 320, 640, 1024, 1280 in `ui.md` section 8 | Three regions do not fit at 1280 (368 pixel video). Wide tier added | `ui.md` section 8, `DESIGN.md` section 5 |
| Content max 80rem for reading pages only | 80rem for everything | The studio fills the viewport; reading pages need a measure | `ui.md` section 8 |
| Fonts: Plex Sans 400 and 600, Plex Mono 400, Newsreader 400 | Booth loads Plex Sans 400, Plex Mono 400, Newsreader 500 | Headings at 600 and the display at 400 are specified but not loaded (GAP-046) | `apps/booth/app/layout.tsx` imports |

### 3.2 Behavior changes

| Change | Replaces | Why |
|---|---|---|
| Timeline blocks are not tab stops. The cue list and the text equivalent are the keyboard path. Preview nudge is Alt plus arrows on a cue row | `ui.md` section 5 and 15.3 describing focusable blocks and handles | A block of 7 pixels cannot meet the target rule (GAP-027) |
| No Undo on Approve. Reject toast offers "Restore to draft" and says it returns to Draft | Undo toasts in the prompts and `ui.md` line 326 | The lifecycle has no un-approve (GAP-011) |
| Gap editor is a form with a preview and an audit record | One paragraph in `ui.md` | The demo's central moment needs it (GAP-012) |
| Timeline text equivalent is always in the DOM | Visible on demand only | REQ-A11Y-005 and 04a section 13.4 |
| Single-key shortcuts and a setting that turns them off, with every action also a button | Keys as the primary path | GAP-024, GAP-052 |
| Time shown as frames only when a frame rate is recorded; otherwise milliseconds | `HH:MM:SS:FF` always | GAP-021 |
| Settings page, launch screen, Access needed screen | None existed | GAP-033 |

### 3.3 Older text to correct in a later commit

Listed in 04a section 17: DESIGN.md placeholder wording, `ui.md` section 8 and the timeline paragraphs, ADR 0009 surface range, `frontend.md` meaning color sentence, and the prompt pack lines named in the weakness table.

## 4. Gap cross-reference

Which gaps this spec resolves by a specified behavior, which it works around, and which stay open because they need an owner decision outside the UI.

| Gap | Treatment | Where |
|---|---|---|
| GAP-009 | Worked around: Approve disabled with a reason until a duration is measured | 04b section 8.3 |
| GAP-010 | Open: restore, revert and unplaced reasons need core fields. The UI words are fixed | 03 section 3 |
| GAP-011 | Resolved in the UI by dropping Undo and the reason dialog. Un-approve is an open decision with a change list | 04b section 8.3 |
| GAP-012 | Resolved | 04b section 15 |
| GAP-016 | Open: the data behavior of a shorter version. The UI creates a new Draft and says so | 04b section 14 |
| GAP-020 | Worked around: the Schedule row reads "Schedule, including voice length" | 04b section 22 |
| GAP-021 | Resolved for display; capture of frame rate is an open core change | 04a section 5.5 |
| GAP-023 | Open: captions are not produced. The matrix marks 1.2.2 open | 04d section 17 |
| GAP-024 | Worked around: buttons for everything, letters optional. A screen reader pass is still required | 04b section 10, 04d section 17 |
| GAP-025 | Resolved in the UI: pause rather than skip, prefetch the next three cues, visible error | 04c section 4.6 |
| GAP-026 | Open: the UI contract for Extended playback is stated, the delivery is the owner's decision | 04b section 9 |
| GAP-027 | Resolved | 04a section 13.4 |
| GAP-028 | Resolved in the UI, with proposed codes that need taxonomy entries | 04c section 4, 04d sections 10 and 13 |
| GAP-029 | Resolved: the spec chooses ui.md over the prompts | This file section 1.4 |
| GAP-030 | Resolved | 04c section 4.9 |
| GAP-031 | Resolved: brackets are shots | 04b section 10 |
| GAP-033 | Open: owner tasks for settings, launch and access screens | 04c section 1.3 |
| GAP-034 | Specified: skip link, landmarks, live hosts, error pages | 04c section 1.4, 04b section 27 |
| GAP-044 | Resolved for layout and gesture rules. Browser list is a proposal to test | 04c section 6 |
| GAP-045 | Resolved in numbers; the gate still needs the pairs added | 04a section 4.8 |
| GAP-046 | Specified; the import change is a code commit | 04a section 5.2 |
| GAP-047 | Specified; the order change is a code commit | 04a section 16 |
| GAP-049 | Resolved in the spec; the older files still need edits | 04a section 17 |
| GAP-052 | Resolved: no repeat, 400ms lockout, selection never advances | 04b section 6 |
| GAP-054 | Resolved | 04a section 5.5 |
| GAP-055 | Resolved | 04b section 27 |
| GAP-003, GAP-005, GAP-006, GAP-014, GAP-015 | Open. The demo path and Access screen are written so they work once these are decided. They do not hide the gaps | 04c section 5, 04d section 14 |

## 5. Mobile treatment

There is no mobile app. None is specified in any requirement, design or task, and this spec does not create one (GAP-044). The surfaces that exist or are planned are the responsive Booth, the Usher CLI and the Projectionist MCP server.

1. **Responsive Booth is the handheld experience.** Layouts for 320 to 639 and 640 to 1023 are in 04a section 13.2 and 04c section 6. The bottom action bar, the sticky video, the bottom sheet inspector, the 44px touch sizes and the rule against swipe decisions are specified there.
2. **Audio needs a press.** Listen mode starts sound only after a press and says so before the first one. A start accuracy target of 250 ms is proposed, not measured.
3. **A future native shell would inherit, not redefine.** 04a section 14 lists exactly what carries over: names, colors, type, spacing, radii, elevation rules, motion and reduced-motion mapping, focus, touch sizes, icon set, status words and the static launch screen. It adds no requirement and no task. It also says what a native shell must not add: haptics, platform blur, larger radii and reworded status words.
4. **No claim.** Copy, README text and any pitch must not say a mobile app exists or is planned until a requirement and a task do.

## 6. Limits of this specification

1. Nothing here was rendered or run. There is no drawn screen, no browser test, no screen reader pass and no device test. Every ratio is a computed design-time number for tokens (truncated to two decimals in these parts, one decimal in the gate), not a measurement of a page.
2. Values for things the repository does not define are proposals marked as proposed: the new tokens, the three error codes, the browser list, the start accuracy target and the retention value placeholder. They need an owner's yes before a build depends on them.
3. The gap mark is a rule set. No file exists. The favicon in the repository is not claimed as the mark.
4. The identity, access and sharing model does not exist (GAP-005, GAP-006). The Access needed screen, the Account settings and the share journey describe the interface that model needs, nothing more.
5. The demo path cannot run until demo data and film print rights exist (GAP-003, GAP-015).
6. Facts quoted from outside the repository (WCAG criteria numbers and names, the W3C H96 technique) were written from memory of the published standards and were not re-fetched here (GAP-056).
