# Ghost Narrator: Google Stitch prompt pack

**Version:** 0.1
**Status:** Pre-alpha. Prompts for design generation only. Nothing generated from them is shipped until its owner task lands.
**Sources of truth:** `ghost-narrator-ui/tokens.css` (hex values, type, motion), `ghost-narrator-ui/DESIGN.md` (identity, contrast table), `ghost-narrator-ui/ui.md` v0.2 (layout, components, keyboard map in section 16, sample data in section 17, state machine in section 18), `ghost-narrator-ui/UI_AUDIT_PROMPT.md` (audit after generation).

`scripts/check-stitch-prompt.test.ts` fails if a hex value here is not in `tokens.css`, if a screen prompt is missing, or if the keyboard map drifts from `ui.md` section 16. If you change a token, change `tokens.css` first, then this file.

## Contents

1. [How to use this pack](#1-how-to-use-this-pack)
2. [Master prompt](#2-master-prompt)
3. [Screen prompts S01 to S15](#3-screen-prompts)
4. [Iteration prompts](#4-iteration-prompts)
5. [Post-generation QA checklist](#5-post-generation-qa-checklist)
6. [Mapping from Stitch screens to React components and routes](#6-mapping-from-stitch-screens-to-react-components-and-routes)

## 1. How to use this pack

1. Start a new Stitch project. Paste the **master prompt** (section 2) first, as the project and design-system prompt. Do not generate a screen from it yet.
2. Paste **one screen prompt** at a time (section 3). Each is self-contained and repeats the essential tokens, so a screen still comes out right if Stitch forgets the master prompt. Generate, review, then move on.
3. Generate S05 (the cue review workspace) early and treat it as the reference screen. Every other screen should look like it belongs to the same product.
4. Fix problems with the **iteration prompts** (section 4), one change per prompt. Do not regenerate a whole screen to change one thing.
5. Run the **QA checklist** (section 5) on every screen before exporting.
6. Export each screen as a self-contained `code.html` plus a screenshot, into `stitch_ghostnarrator/<sNN_screen-name>/`, one folder per screen, as the 15 folders there already show (`s01_landing` to `s15_mobile_review`). The exports are a visual reference. The real components are written in React and Tailwind against `tokens.css` (section 6). Never paste exported hex values into components.

What the first Stitch round (the earlier Necromancer project) taught us, and what these prompts do about it:

| Observed in the earlier output | What these prompts do |
|---|---|
| Neon lime on charcoal, glow on active items | One tungsten amber accent, no glow, no gradients, a first-class light theme |
| Uppercase micro-labels on almost every element | Sentence case. Uppercase only for at most one micro-label per screen region |
| Pseudo-technical flourishes (seals, certificates, quota meters) | Banned by name. Only data that exists in the product appears |
| Identical rounded card grids with an icon in a circle | Dense lists, tables and split panes. Cards only where the content is a card |
| Filler statistics and generic names | Exact sample content from `ui.md` section 17. No invented numbers |
| Layout described loosely, so regions drifted | Every screen lists its regions, sizes and order |

Generation is not deterministic. Treat the output as a draft and run the QA checklist every time.

## 2. Master prompt

Paste everything inside the block.

```text
You are designing Ghost Narrator, a web studio for audio description. Design it like a professional editing suite (think DaVinci Resolve's Edit page, Pro Tools, Linear and Frame.io), not like a marketing site and not like a generic SaaS dashboard.

PRODUCT
Ghost Narrator is a studio where AI drafts audio description from video frames, a human describer approves every line, and a scheduler places each approved line so it never collides with speech, other descriptions, or title cards read aloud. Audio description is a spoken track that tells blind and low-vision viewers what is happening on screen. The product is for short clips of 60 to 180 seconds. It is pre-alpha, and the interface says so honestly.

USERS (design for these real people)
1. Describer: a freelance audio describer or accessibility specialist at a media company. Reviews 20 to 60 cues per clip, wants speed and keyboard control, and is responsible for every published line.
2. Blind or low-vision reviewer: a quality reviewer who checks the result by ear in Listen mode and navigates with a screen reader.
3. Judge: a hackathon judge who must see real behavior in under three minutes with no sign-in.
4. Developer: an engineer who runs a command line tool that finds videos with no description track.

PLATFORM
Desktop-first web app, 1280 px wide design target, fully usable at 320 px. Next.js and Tailwind will implement it later, so use plain semantic HTML landmarks, real buttons, real lists and real tables.

PERSONALITY
An editing suite at night: calm, exact, dense, quiet. Warm near-black surfaces, ivory text, one tungsten amber accent like a lamp on a console. A first-class paper-white light theme for daytime use. Authority comes from precision and restraint, not from decoration. The human decision is the center of the product, so approved, rejected and draft must be unmistakable at a glance.

DESIGN PRINCIPLES
1. The human decides. Machine text looks like Draft until a person acts.
2. Words before color. Every status and result is a word, plus an icon or pattern, plus color. Never color alone.
3. The cue list is the editor. It is complete and keyboard operable. The timeline is a secondary, read-only view.
4. Calm density. Use space deliberately: tight rows, clear hierarchy, generous only around the one thing that needs attention.
5. Honest states. Loading, empty, error and partial states exist for every data view. Missing data is shown as missing.
6. Plain language. Sentence case labels. No jargon without a plain subtitle.

COLOR TOKENS (use these exact values, no others)
| Role | Dark theme (default) | Light theme |
| Page background | #121110 | #fbf8f1 |
| Panel | #1b1917 | #eee9dd |
| Raised surface | #24211e | #e5dfd0 |
| Dialog and menu surface | #2b2825 | #ffffff |
| Hairline border | #34302b | #d6cfbf |
| Strong border (inputs, boundaries) | #7a7266 | #857c6b |
| Primary text | #ede6d6 | #1d1a16 |
| Secondary text | #b5ad9d | #4f483e |
| Tertiary text | #948c7d | #6b6354 |
| Accent (primary button, focus ring, playhead) | #e0a458 | #8f5c0c |
| Text on accent | #1a1307 | #fffaf0 |
| Approved and fits | #7fb58a | #2f6b3f |
| Rejected, error, unplaced | #d9776b | #a83a2e |
| Information and speech lane | #8fa3b8 | #3d5670 |
Status tints for chips: approved #1c2a20 (light #dfeadb), rejected #2e1b18 (light #f3ddd8), info #1b222a (light #dde5ec), extended #2e2414 (light #f3e6cb).
Amber is the only accent. It means "act here" or "now": the primary button, the focus ring, the playhead, and an Extended pause. Red appears only for Rejected, errors and Unplaced. Green appears only for Approved and "fits". Blue-grey is for information and the speech lane. Show both themes by giving every screen a theme switch.

TYPOGRAPHY
Newsreader (serif) only for display headings: the landing headline, the page title on About, and the Listen mode caption. IBM Plex Sans for everything in the interface. IBM Plex Mono with tabular numerals for timecodes in HH:MM:SS:FF, durations, error codes and keyboard keys. Sizes: 12, 14, 16, 18, 20, 24, 32, 44 px. Body 14 px in the studio and 16 px on reading pages. Line height 1.5 body, 1.2 headings. Sentence case everywhere. Uppercase micro-labels are allowed at most once per screen region and never on buttons.

SPACING AND SHAPE
4 px grid: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64. Radius 2 px on chips, 4 px on buttons and inputs, 6 px on panels and dialogs, never more. Separate regions with 1 px hairlines, not shadows. Studio cue rows are 56 px tall. Targets are at least 24 px, primary actions 44 px.

ELEVATION
No shadows, no blur, no glassmorphism. Layers are shown by a lighter surface step and a hairline. Dialogs sit on the dialog surface with a hairline and a flat dimmed backdrop.

MOTION
60 to 280 ms, easing cubic-bezier(0.2, 0, 0, 1). A cue snaps into its gap in 280 ms with cubic-bezier(0.3, 0.9, 0.3, 1). Motion shows a change of state, never decorates. Everything has a non-motion equivalent under prefers-reduced-motion. No looping animation, no parallax, no scroll-triggered effects.

COMPONENT RULES
- Buttons: primary is solid amber with dark text, one per view region. Secondary is a hairline outline. Destructive uses red text on a hairline outline, never a solid red fill except in a confirmation dialog.
- Status chips: a word (Draft, Approved, Rejected, Extended, Placed, Unplaced), a small line icon, a tint. Draft uses a dashed outline and a dashed-circle icon.
- Cue row: index, cue text up to three lines, status chip, result chip, duration and window in mono. Selected row has a 2 px amber bar on its left edge and the raised surface.
- Inputs: strong border, 4 px radius, visible label above, never placeholder-only labels.
- Tables and lists use hairline row separators, no zebra striping, no cards inside cards.
- Icons: simple 1.5 px line icons used only where they carry meaning (status, play controls). No decorative icons, no icon-in-circle tiles, no emoji.

INTERACTION RULES
- Command palette: Not planned (UD-014). Single-key shortcuts only inside the cue list, inspector and player.
- Keys: Space play or pause, J back 5 s, K pause, L forward 5 s, Up and Down between cues, [ and ] previous and next shot, A approve, R reject, E edit, X extend, M mute original audio, Esc closes dialogs or leaves Listen mode, ? shows the keyboard map.
- Status changes are never optimistic: the row shows "Saving" and then the server result.
- Skeletons only for waits over 200 ms. Under 200 ms show nothing.
- Hover reveals timing handles on timeline blocks. Visible focus on every interactive element.
- Every destructive or publishing action goes through a dialog that names what will happen.

ACCESSIBILITY RULES
Target WCAG 2.2 AA as a diagnostic, never claim conformance. Body text contrast at least 4.5:1, UI boundaries and focus rings at least 3:1, in both themes. Visible 2 px amber focus ring with 2 px offset. A skip link is the first focusable element. One h1 per page. Landmarks: header, nav, main, footer. Status is announced in a polite live region. No information by color alone. Reflow at 320 px with no horizontal scroll of the main content.

DATA REALISM RULES
Use one public-domain silent horror film for all content: Nosferatu (1922, directed by F. W. Murnau, screenplay by Henrik Galeen). Cast: Max Schreck (Count Orlok), Gustav von Wangenheim (Thomas Hutter), Greta Schroder (Ellen), Alexander Granach (Knock). Timecodes are HH:MM:SS:FF at 24 frames per second. Cue sentences are original, present tense, describe what is seen, and are labeled "Sample". Statuses are exactly Draft, Approved, Rejected, Extended, Unplaced. Confidence is a word plus a value, for example "High, 0.91". Never use lorem ipsum, never invent statistics, user counts, uptime, awards, testimonials or logos.

AVOID (these make a design look machine-generated)
- Neon or lime green on charcoal, any glow, any gradient, glassmorphism, blur, neumorphism.
- A hero with a blob, orbs, a floating dashboard mockup, or an abstract gradient mesh.
- Rows of equal rounded cards, each with an icon in a colored circle and a one-line blurb.
- Uppercase letter-spaced labels on everything.
- Pseudo-technical flourishes: cryptographic seals, Merkle certificates, quota meters, "system online" pulses, fake terminal chrome, hash strings, radar or scanner graphics.
- Filler metrics ("99.9% uptime", "10x faster"), made-up testimonials, logo walls.
- Stock phrases: "Unlock the power of", "Frictionless", "Supercharge", "Elevate", "Next-generation", "Welcome back!".
- Em dashes and en dashes anywhere in the text. Use commas, colons, periods or the word "to". No emoji.
- Mixed radii, more than three font sizes in one panel, more than one accent color, drop shadows, pill-shaped buttons.
- Placeholder images of people at laptops. Use film frames described as gray framed rectangles with a caption, not stock photos.
```

## 3. Screen prompts

Every screen prompt below starts with the same compact token block so it stands alone. The block is repeated on purpose. Each prompt names its regions, its exact content, its states, its interactions and its keyboard shortcuts.

### S01 Landing

Route `/`. Restrained, editorial, product-led. No hero blob.

```text
Design the Ghost Narrator landing page, desktop 1280 px, dark theme with a visible theme switch.

TOKENS
Dark: page #121110, panel #1b1917, raised #24211e, hairline #34302b, text #ede6d6, secondary #b5ad9d. Light: page #fbf8f1, panel #eee9dd, hairline #d6cfbf, text #1d1a16, secondary #4f483e.
Accent only for the primary button, focus ring and playhead: dark #e0a458 with text #1a1307, light #8f5c0c with text #fffaf0. Green #7fb58a approved, red #d9776b rejected, blue-grey #8fa3b8 info.
Fonts: Newsreader for the one display headline only, IBM Plex Sans for the rest, IBM Plex Mono with tabular numerals for timecodes.
Shape: 1px hairlines, no shadows, no gradients, radius 2/4/6px max, 4px grid. Sentence case. No em dashes, no en dashes, no emoji, no lorem ipsum.

REGIONS (top to bottom, content column max 1120 px, left aligned, 12-column grid)
1. Skip link, then header 56 px: wordmark "Ghost Narrator" in IBM Plex Sans semibold, nav links Home, Demo, Projects, About, a theme switch (Dark, Light) and a status text "Pre-alpha".
2. Intro, two columns. Left 7 columns: h1 in Newsreader 44 px, "A person approves every line of audio description." Under it, one sentence in 18 px secondary text: "Ghost Narrator drafts descriptions from video frames. You review each one. A scheduler places the approved lines so none lands on speech, on another description, or on a title card being read aloud." Two buttons: primary "Open the demo clip" and secondary "Read how it works". Under the buttons, a mono line: "Pre-alpha. The scheduler and the studio are not built yet." Right 5 columns: a framed 16:9 gray rectangle labeled "Frame from Nosferatu (1922), public domain" with, below it, a bordered strip showing one sample cue: "00:00:12:10 to 00:00:15:05" in mono, text "Hutter, in a high-collared coat, bends over a trunk and folds a map across his knee.", a chip "Approved" and a chip "Placed". Label the strip "Sample".
3. Section "How a line gets on the track", a numbered list of four steps in a single horizontal hairline-separated row, not cards: 1 Draft (the model writes a candidate from a frame), 2 Review (you approve, edit or reject), 3 Place (the scheduler finds a gap), 4 Export (a WebVTT track and an optional audio mix). Each step has a title, one sentence and nothing else.
4. Section "What it promises": a bordered block with the exact sentence in 18 px: "No description is ever scheduled on top of speech, on top of another description, or on top of a title card being read aloud, and every approved line fits its window or becomes a labeled pause." Under it, secondary text: "Ghost Narrator supports a WCAG 1.2.5 workflow. It does not certify that a video conforms to WCAG."
5. Section "Status": a two-column definition list of what exists and what is Planned. Done: specifications, steering, domain types. Planned: scheduler, analysis pipeline, studio. Use the words Done and Planned as chips. No percentages.
6. Footer: "Pre-alpha", MIT license, link "Source".

STATES AND INTERACTIONS
Hover on links underlines them. Buttons show a 2px amber focus ring with a 2px offset. Theme switch changes the whole page in 160 ms and remembers the choice. Reduced motion: no transition.
KEYBOARD: Tab order follows the visual order starting with the skip link. The command palette is Not planned (UD-014).
Do not add a testimonial, logo wall, statistics row, pricing, or newsletter form.
```

### S02 Project library

Route `/app`.

```text
Design the Ghost Narrator project library, desktop 1280 px, dark theme.

TOKENS
Dark: page #121110, panel #1b1917, raised #24211e, hairline #34302b, text #ede6d6, secondary #b5ad9d, tertiary #948c7d. Light: page #fbf8f1, panel #eee9dd, hairline #d6cfbf, text #1d1a16, secondary #4f483e.
Accent only for the primary button, focus ring and playhead: dark #e0a458 with text #1a1307, light #8f5c0c with text #fffaf0. Green #7fb58a approved, red #d9776b rejected or error, blue-grey #8fa3b8 info.
Fonts: IBM Plex Sans UI, IBM Plex Mono with tabular numerals for timecodes and counts, Newsreader not used here.
Shape: 1px hairlines, no shadows, radius 2/4/6px max, 4px grid, rows 56px. Sentence case. No em dashes, no en dashes, no emoji.

REGIONS
1. Header 56 px: wordmark, nav (Home, Demo, Projects current with aria-current, About), theme switch, a ghost button "Command menu" showing the keys Ctrl K in mono.
2. Page title row: h1 "Projects" in IBM Plex Sans 24 px, on the right a primary button "New project" (44 px tall).
3. Toolbar: a labeled search field "Search projects", a segmented control for status filter (All, Analyzing, In review, Ready to export), and a sort select "Last opened".
4. Table, full width, hairline row separators, columns: Name, Film frame (a 64 by 36 px gray rectangle), Length, Cues, Review progress, Last opened, row actions menu. Rows:
   - "Nosferatu, opening reel (Sample)" | 2 min 14 s | 6 cues | "3 of 6 reviewed" with a thin plain bar | "Today, 14:32"
   - "Cabinet of Dr. Caligari, fair scene (Sample)" | 1 min 48 s | 0 cues | "Analyzing, stage 3 of 7" | "Today, 13:05"
   - "Nosferatu, ship sequence (Sample)" | 1 min 02 s | 9 cues | "Ready to export" with a green check and the words | "Yesterday"
   The first row is selected: raised surface and a 2px amber bar on the left edge. Name is a link. Length and counts in mono.
5. Below the table, a bordered, dismissible panel "Start with the demo clip": three plain lines of text and a secondary button "Open the demo clip".
6. Footer.

STATES
Loading over 200 ms: skeleton rows with the same 56 px height. Empty: heading "No projects yet", one sentence explaining that a project is one clip plus its description track, primary button "Open the demo clip", secondary "Upload a video". Error: inline message "We could not load your projects." with mono code E_NOT_FOUND hidden unless relevant and a Retry button. Offline: a banner "You are offline. Your list may be out of date."
INTERACTIONS: Up and Down move row selection, Enter opens the project. The command palette is Not planned (UD-014). Row actions menu has Open, Rename, Delete project. Delete opens a dialog naming the project and its cue count and requires typing the project name.
Do not add stat cards, charts, avatars or an activity feed.
```

### S03 New project

Route `/app`, opened from "New project" as a page section or dialog.

```text
Design the Ghost Narrator new project screen with upload and a demo-clip picker, desktop 1280 px, dark theme.

TOKENS
Dark: page #121110, panel #1b1917, raised #24211e, dialog #2b2825, hairline #34302b, strong border #7a7266, text #ede6d6, secondary #b5ad9d. Light: page #fbf8f1, panel #eee9dd, dialog #ffffff, hairline #d6cfbf, strong border #857c6b, text #1d1a16.
Accent only for the primary button, focus ring and playhead: dark #e0a458 with text #1a1307, light #8f5c0c with text #fffaf0. Red #d9776b for errors, green #7fb58a for success.
Fonts: IBM Plex Sans UI, IBM Plex Mono with tabular numerals for sizes, limits and error codes.
Shape: 1px hairlines, no shadows, radius 4px inputs and 6px panels, 4px grid. Sentence case. No em dashes, no en dashes, no emoji.

REGIONS
1. Header as in the project library. Breadcrumb "Projects / New project". h1 "New project".
2. Two columns separated by a hairline, left 7 columns, right 5.
   Left, "Upload a video": a dashed-outline drop area 220 px tall with the text "Drop a video here or choose a file", a secondary button "Choose a file". Under it a limits table in mono: Length: up to 180 seconds (default, Assumption A-10). File size: up to 500 MB (default). Formats: any video the studio can decode. Note: "Target 60 to 180 seconds. Feature-length films are out of scope." Below, a labeled text input "Project name" and a select "Voice" with value "Matthew (Standard)". A primary button "Create project" disabled until a file is chosen, with the reason text "Choose a file first" beside it.
   Right, "Or start from a demo clip": a list of three radio rows, each with a 96 by 54 px gray frame placeholder, title, length, license line. Rows: "Nosferatu, opening reel", 2 min 14 s, "Public domain print, license stated at source"; "Cabinet of Dr. Caligari, fair scene", 1 min 48 s, "Public domain print, license stated at source"; "Nosferatu, ship sequence", 1 min 02 s, "Public domain print, license stated at source". Below, the note "Demo clips are already analyzed. You will not wait." and a primary button "Open this clip".
3. Selected file state (show it): file name "nosferatu_reel_01.mp4", size "48.2 MB", length "2 min 14 s", a check and the word "Within limits", a "Remove" text button.

STATES
Uploading: "Sending 31.4 MB of 48.2 MB" in mono with a plain determinate bar (the browser knows the bytes), and a Cancel button. Rejected: red-bordered message with mono code E_INGEST_TOO_LARGE and the text "This file is longer or larger than the limit." Another: E_INGEST_UNSUPPORTED, "This file is not a video the studio can read." Both keep the chosen project name.
INTERACTIONS: Dropping a file validates it before upload. Arrow keys move through the demo radio group, Enter opens the clip. Esc closes the dialog form if used as a dialog. Focus returns to the New project button.
Do not add pricing, plan upsells or an AI sparkle icon.
```

### S04 Analysis in progress

Route `/app/[projectId]` while the analysis runs.

```text
Design the Ghost Narrator analysis progress view for a clip being analyzed, desktop 1280 px, dark theme.

TOKENS
Dark: page #121110, panel #1b1917, raised #24211e, hairline #34302b, text #ede6d6, secondary #b5ad9d, tertiary #948c7d. Light: page #fbf8f1, panel #eee9dd, hairline #d6cfbf, text #1d1a16, secondary #4f483e.
Accent only for the primary button, focus ring and playhead: dark #e0a458 with text #1a1307, light #8f5c0c with text #fffaf0. Green #7fb58a done, red #d9776b failed, blue-grey #8fa3b8 info.
Fonts: IBM Plex Sans UI, IBM Plex Mono with tabular numerals for elapsed time and error codes.
Shape: 1px hairlines, no shadows, no glow, radius 2/4/6px max, 4px grid. Sentence case. No em dashes, no en dashes, no emoji.

REGIONS
1. Header and breadcrumb "Projects / Cabinet of Dr. Caligari, fair scene (Sample)". Project secondary nav: Studio (current), Export, Audit log. h1 is the project name.
2. Left 5 columns: "Analysis" panel with an ordered list of the eight real stages, each row 48 px with the state in words: 1 Probe, Done, 2 s. 2 Shots, Done, 6 s. 3 Title cards, Running, 14 s. 4 Speech map, Waiting. 5 Drafts, Waiting. 6 Critic, Waiting. 7 Measure, Waiting. 8 Schedule, Waiting. The running row has aria-current="step", a 2px amber bar on the left and an amber playhead-style marker, not a spinner. Done rows have a green check and the word Done. Waiting rows are tertiary text with a dashed circle. Above the list the sentence "Stage 3 of 8, Title cards, running for 14 s." There is no percentage bar, because the worker reports stages, not fractions.
3. Right 7 columns: the video player with the clip (gray 16:9 frame with a play button and a mono timecode 00:00:00:00 / 00:01:48:00) and, under it, "Drafts so far" which says "No drafts yet. Drafts start at stage 5." in an empty-state panel.
4. A secondary button "Cancel analysis" with a confirmation dialog that says what is kept.

STATES
Failed stage (show as a second variant of the same screen): stage 5 Drafts row turns red with a cross and the word Failed, mono code E_VISION_UNAVAILABLE, sentence "The drafting service is not available. Drafts you already have are kept.", buttons "Retry stage 5" (primary) and "Keep what I have". A polite live region announces each stage change in words, for example "Stage 3, Title cards, done."
INTERACTIONS: The page keeps focus where it is when stages change. Reduced motion: the running marker is a static bar. No confetti, no celebratory animation when the run finishes, only the sentence "Analysis finished. 6 drafts are ready to review." and a primary button "Start review".
Do not add a fake percentage, an ETA that is not measured, or a pulsing orb.
```

### S05 Cue review workspace

Route `/app/[projectId]`. This is the hero screen. Generate it first.

```text
Design the Ghost Narrator cue review workspace, the main screen of the product, desktop 1440 by 900, dark theme. It must feel like a professional editing suite: dense, calm, keyboard-first.

TOKENS
Dark: page #121110, panel #1b1917, raised #24211e, dialog #2b2825, hairline #34302b, strong border #7a7266, text #ede6d6, secondary #b5ad9d, tertiary #948c7d. Light: page #fbf8f1, panel #eee9dd, raised #e5dfd0, hairline #d6cfbf, text #1d1a16, secondary #4f483e.
Accent only for the primary button, focus ring, selected-row bar and playhead: dark #e0a458 with text #1a1307, light #8f5c0c with text #fffaf0. Green #7fb58a approved and fits, red #d9776b rejected and unplaced, blue-grey #8fa3b8 info and speech lane. Extended pause uses the amber.
Fonts: IBM Plex Sans UI at 14 px, IBM Plex Mono with tabular numerals for every timecode HH:MM:SS:FF and duration.
Shape: 1px hairlines, no shadows, no gradients, radius 2px chips, 4px buttons, 6px panels, 4px grid, cue rows 56 px. Sentence case. No em dashes, no en dashes, no emoji.

LAYOUT (three panes separated by 1px hairlines, full viewport height, no page scroll, each pane scrolls on its own)
Top bar 48 px: breadcrumb "Projects / Nosferatu, opening reel (Sample)", secondary nav Studio (current), Export, Audit log, a "Listen" button, a "Settings" button, theme switch, "Command menu Ctrl K".
Summary bar 40 px under it (a polite live region): "6 cues. 2 Placed, 1 Extended, 1 Unplaced, 1 Draft, 1 Rejected. Export is blocked until the Unplaced cue is resolved." with a link "Go to cue 5".
Left pane, 28 rem wide, "Cues": a filter radio group (All, Draft, Approved, Rejected, Extended, Unplaced), a count line "6 of 6 cues", then the ordered cue list. Each row: index, shot id in mono, cue text up to three lines, status chip, result chip, mono line "00:00:12:10 to 00:00:15:05, 2.8 s". Rows (sample data):
1 | 00:00:12:10 to 00:00:15:05 | Hutter, in a high-collared coat, bends over a trunk and folds a map across his knee. | Approved | Placed
2 | 00:00:21:00 to 00:00:23:12 | Knock leans over his desk and reads a letter covered in strange symbols. | Approved | Placed
3 | 00:00:34:06 to 00:00:36:18 | Villagers at the inn go still as Hutter says the Count's name. | Draft | Not scheduled, "Confidence Medium, 0.74"
4 | 00:00:41:14 to 00:00:45:02 | A coach with a black team waits on the empty road. A hooded driver does not turn his head. | Extended | Placed with pause, 1.2 s
5 | 00:00:52:20 to 00:00:55:09 | Orlok stands in the arched doorway, very tall, hands held in front of him. | Approved | Unplaced, reason "No gap near this shot is long enough for the cue."
6 | 00:01:03:01 to 00:01:05:16 | Ellen sits up in bed, eyes open, and walks toward the balcony rail. | Rejected | Not scheduled
Row 3 is selected: raised surface, 2px amber bar on the left edge. Row 5 shows a red warning-triangle icon with the word Unplaced.
Center pane: video player (gray 16:9 frame, transport: play, back 5 s, forward 5 s, mute original audio, timecode 00:00:36:02 / 00:02:14:00 in mono), under it the current cue as text "Villagers at the inn go still as Hutter says the Count's name." labeled "Cue 3, Draft". Below, the read-only timeline: a time ruler, four lanes (Speech in blue-grey blocks, Read-aloud block in secondary-text hatched blocks, Cue in green blocks, Pause in amber blocks), empty gaps as outlined spans, an amber playhead line with a mono timecode flag, and a button "Show as list" for the text equivalent. Cue blocks show a pattern per lane, not only color. Cue 5 block is red-outlined with a warning triangle. Hovering a block shows two timing handles and a tooltip "Start 00:00:52:20, end 00:00:55:09, 2.5 s". Dragging a block shows live feedback with icon and words: a green check "Fits", an amber pause icon "Extends by 1.2 s", a red cross "No room"; releasing restores the scheduled start (preview only).
Right pane, 22 rem wide, "Cue inspector": status chip "Draft" with dashed outline, text area labeled "Cue text" with "12 words", "Window 00:00:34:06 to 00:00:36:18", "Confidence Medium, 0.74", a source frame thumbnail with alt text, "Critic findings" list (Length: longer than the window, an extended pause or a shorter alternative may be needed. Continuity: checked. Speculation: none found.), provenance line in mono "Model id and prompt version recorded". Action buttons for Draft: primary "Approve cue" with key hint A, secondary "Reject" with R, secondary "Save edit" with E. Disallowed actions are not rendered. Footer of the app: "Property tests: not run yet" as text (it shows real run counts only when recorded runs exist).

KEYBOARD MAP (show it in a "Keyboard map" popover on ?, as a two-column table, key in mono, action in sans)
| Key | Action |
|---|---|
| Ctrl or Cmd+K | Not planned (UD-014) |
| Space | Play or pause |
| J | Back 5 seconds |
| K | Pause |
| L | Forward 5 seconds |
| Up, Down | Previous or next cue |
| [, ] | Previous or next shot |
| A | Approve the selected Draft cue, or revert an Extended cue to standard |
| A | Restore the selected Rejected cue to Draft |
| R | Reject the selected cue |
| E | Edit the selected cue |
| X | Extend the selected Approved cue |
| Shift+A | Not planned (UD-015) |
| M | Mute or unmute the original audio |
| F | Mark the current cue for review |
| Left, Right | Playhead by 1 frame. Shift for 1 second |
| Alt+Left, Alt+Right | Preview the cue 1 frame earlier or later |
| Enter | Select the matching cue in the list |
| Escape | Close, cancel, or leave Listen mode |
| ? | Show the keyboard map |
Single-key shortcuts work only while focus is in the cue list, the inspector buttons or the player. They are off in text fields.

INTERACTIONS
Pressing A on cue 3 changes the row to "Saving", then to Approved and Placed after the server answers, and the schedule summary updates in the live region: "Cue 3 moved to 00:00:34:06, fits." The cue block on the timeline slides into its gap in 280 ms. A toast reads "Cue 3 approved. Reject then Restore to Draft, or Edit, changes it." bottom center for 6 seconds and has no Undo button. Under reduced motion the block jumps and the timecode gets a static outline. The command palette is Not planned (UD-014), so this screen has no palette dialog.
Do not add a stat dashboard, a chat panel, an "AI assistant" sparkle button, or a score.
```

### S06 Cue edit and reject with reason

Route `/app/[projectId]`, inspector state.

```text
Design two states of the Ghost Narrator cue inspector: inline editing, and rejecting with a reason. Desktop 1440 by 900, dark theme. Show the cue list on the left and the inspector on the right, with the same layout as the cue review workspace, the video pane dimmed behind nothing (no overlay).

TOKENS
Dark: page #121110, panel #1b1917, raised #24211e, dialog #2b2825, hairline #34302b, strong border #7a7266, text #ede6d6, secondary #b5ad9d. Light: page #fbf8f1, panel #eee9dd, dialog #ffffff, hairline #d6cfbf, strong border #857c6b, text #1d1a16.
Accent only for the primary button, focus ring and playhead: dark #e0a458 with text #1a1307, light #8f5c0c with text #fffaf0. Green #7fb58a approved and fits, red #d9776b rejected and error.
Fonts: IBM Plex Sans UI 14 px, IBM Plex Mono with tabular numerals for timecodes and keys.
Shape: 1px hairlines, no shadows, radius 4px inputs and buttons, 6px panels, 4px grid. Sentence case. No em dashes, no en dashes, no emoji.

STATE A, inline edit of cue 4 (status Extended)
The inspector shows a notice line above the field: "Saving returns this cue to Draft and re-measures it." The cue text turns into a labeled textarea "Cue text" with the value "A coach with a black team waits on the empty road. A hooded driver does not turn his head." Under it in mono: "17 words, about 4.8 s, window 00:00:41:14 to 00:00:45:02". Live fit line with icon and words: amber pause icon "Extends by 1.2 s". Buttons: primary "Save as Draft" with hint Ctrl Enter, secondary "Cancel" with hint Esc. Ctrl or Cmd+Z and Shift+Z undo and redo inside the field.
After saving, the row shows "Saving", then Draft, and a toast "Cue 4 saved as Draft" with an Undo button.

STATE B, reject cue 3 with a reason
Pressing R rejects at once and shows a toast with a "Restore to Draft" button. The secondary panel button "Reject with reason" opens a small dialog (dialog surface, hairline, 6px radius, flat dimmed backdrop) titled "Reject cue 3". Body: the cue text in quotes and a labeled radio group "Reason (optional)": Not what is on screen, Too long for the gap, Guesses at what a character thinks, Duplicates another cue, Other. A labeled textarea "Note" appears under Other. Buttons: secondary "Cancel" (Esc), destructive-outline "Reject cue" (red text, hairline outline). Text: "The cue stays in the audit log and can be restored to Draft." Focus starts on the first radio and returns to the cue row on close.

STATES
Save failed: the field keeps the typed text, an inline error with mono code E_VALIDATION or E_STATE_ILLEGAL_TRANSITION, the plain message, and a Retry button. Status changes are never optimistic.
KEYBOARD: E edit, R reject, A approve or restore, X extend, Esc cancel, Ctrl or Cmd+Enter save.
Do not add emoji reactions, a smiley feedback widget, or an AI rewrite sparkle button.
```

### S07 Approve all review gate dialog

Route `/app/[projectId]`, dialog.

```text
Design the Ghost Narrator review gate dialog for approving all Draft cues in view. The Shift+A shortcut is Not planned (UD-015), so the dialog opens from its button only. Desktop 1440 by 900, dark theme. The cue review workspace is visible behind a flat dimmed backdrop.

TOKENS
Dark: page #121110, panel #1b1917, dialog #2b2825, hairline #34302b, strong border #7a7266, text #ede6d6, secondary #b5ad9d, tertiary #948c7d. Light: page #fbf8f1, dialog #ffffff, hairline #d6cfbf, strong border #857c6b, text #1d1a16, secondary #4f483e.
Accent only for the primary button, focus ring and playhead: dark #e0a458 with text #1a1307, light #8f5c0c with text #fffaf0. Green #7fb58a approved, red #d9776b rejected or unplaced.
Fonts: IBM Plex Sans UI, IBM Plex Mono with tabular numerals for timecodes.
Shape: 1px hairlines, no shadows, radius 6px dialog, 4px buttons, 4px grid. Sentence case. No em dashes, no en dashes, no emoji.

DIALOG (560 px wide, centered, role dialog, focus trapped)
Title: "Approve 2 Draft cues in view". Sentence: "You are the reviewer of record. Approving schedules these cues and makes them part of the exported track. Nothing is published until you approve it."
A scrollable list of the cues to be approved, each row with index, mono window, cue text and the confidence word and value:
3 | 00:00:34:06 to 00:00:36:18 | Villagers at the inn go still as Hutter says the Count's name. | Medium, 0.74
7 | 00:01:12:00 to 00:01:14:20 | Ellen draws the curtain aside and looks out at the street. | Low, 0.58
Rows with Low confidence show an info icon and the words "Read this one before approving." Filter note: "Filter is Draft. Rejected, Extended and Approved cues are not affected."
Required control: a checkbox labeled "I read these 2 cues." The primary button "Approve 2 cues" stays disabled until it is checked, with the text "Check the box to continue" beside it. Secondary "Cancel" (Esc). Focus starts on the list heading, then the checkbox.
After confirm: the dialog closes, the summary bar announces "2 cues approved by you at 14:32", and a toast without an Undo button shows for 6 seconds. It says each cue can be rejected and restored to Draft one at a time.

STATES
Zero Draft cues in view: the approve-all command is not shown. Partial failure: the dialog stays open and says "1 of 2 cues was approved. Cue 7 failed with E_VALIDATION." with a Retry button and the failed row marked in red with icon and word.
KEYBOARD: Tab cycles inside the dialog, Esc closes, Space toggles the checkbox, Enter activates the focused button only.
Do not add a progress ring, confetti, or the phrase "AI-approved".
```

### S08 Listen mode

Route `/app/[projectId]?mode=listen` and `/demo?mode=listen`.

```text
Design Ghost Narrator Listen mode, a fullscreen, eyes-closed playback view for judging the audio description by ear, desktop 1440 by 900, dark theme, and the same layout at 390 px wide.

TOKENS
Dark: page #121110, panel #1b1917, hairline #34302b, text #ede6d6, secondary #b5ad9d, tertiary #948c7d. Light: page #fbf8f1, panel #eee9dd, hairline #d6cfbf, text #1d1a16, secondary #4f483e.
Accent only for the primary button, focus ring and playhead: dark #e0a458 with text #1a1307, light #8f5c0c with text #fffaf0. Green #7fb58a approved, blue-grey #8fa3b8 speech.
Fonts: Newsreader for the spoken caption only, IBM Plex Sans UI, IBM Plex Mono with tabular numerals for the timecode.
Shape: 1px hairlines, no shadows, no glow, radius 4px controls, 4px grid, controls at least 44 px. Sentence case. No em dashes, no en dashes, no emoji.

LAYOUT (single column at every width, content max 720 px, centered, the video is hidden by default)
1. Top strip: a text button "Leave Listen mode" with the key hint Esc on the left, "Nosferatu, opening reel (Sample)" in secondary text, a toggle "Show video" (off) and a toggle "Mute original audio" with key hint M.
2. Center: a large caption area. A small label "Describer, now speaking" appears only while a cue is spoken. The cue text appears in Newsreader 32 px: "A coach with a black team waits on the empty road. A hooded driver does not turn his head." The caption shows only what is being spoken, and is empty with the text "Listening" in secondary text between cues. Below the caption a mono line: "Cue 4 of 6, Extended pause of 1.2 s, 00:00:41:14".
3. Transport row, large 56 px targets: back 5 s (J), play or pause (Space, primary amber), forward 5 s (L), and a mono timecode "00:00:41:14 / 00:02:14:00".
4. A thin scrubber with the amber playhead and markers at each cue start, each reachable with keyboard, with a time label on focus.
5. At the bottom, a secondary button "Mark this cue for review" with key hint F, and a link "Open the transcript" that expands a list of all cues with their windows in mono.

BEHAVIOR
Descriptions are spoken through the studio's own audio player, because browsers do not natively support description tracks. The caption text is not announced by the screen reader unless requested: a button "Read the current cue aloud" announces it once. Extended cues pause the video; the caption says "Paused for description" with a pause icon and the words. No autoplay with sound: the first state shows the primary button "Start listening".
KEYBOARD: Space play or pause, J back 5 s, L forward 5 s, M mute original audio, F mark for review, Esc leave Listen mode, ? keyboard map.
Reduced motion: caption changes without fade. Do not add a waveform animation, visualizer bars, or a microphone icon.
```

### S09 Export panel

Route `/app/[projectId]/export`.

```text
Design the Ghost Narrator export page, desktop 1280 px, dark theme.

TOKENS
Dark: page #121110, panel #1b1917, raised #24211e, hairline #34302b, strong border #7a7266, text #ede6d6, secondary #b5ad9d. Light: page #fbf8f1, panel #eee9dd, hairline #d6cfbf, text #1d1a16, secondary #4f483e.
Accent only for the primary button, focus ring and playhead: dark #e0a458 with text #1a1307, light #8f5c0c with text #fffaf0. Green #7fb58a approved and ready, red #d9776b blocked.
Fonts: IBM Plex Sans UI, IBM Plex Mono with tabular numerals for code, timecodes and file names.
Shape: 1px hairlines, no shadows, radius 4px, 6px panels, 4px grid. Sentence case. No em dashes, no en dashes, no emoji.

REGIONS
1. Header, project secondary nav (Studio, Export current, Audit log), h1 "Export".
2. Readiness bar (a status region): either green check and "Ready to export. 5 cues will be exported." or red warning and "Export is blocked. 1 approved cue is Unplaced." with a link "Go to cue 5". Show the blocked variant as the main screen and the ready variant as a second frame. Blocked state disables every export button and says why next to each.
3. Three stacked sections separated by hairlines, not cards:
   a. "WebVTT description track": file name "nosferatu_reel_01.descriptions.vtt" in mono, a read-only code preview of the first lines (WEBVTT header, then cues with timecodes like 00:00:12.416 --> 00:00:15.208 and the cue text), a note "Browsers do not play description tracks natively. Use the player below or the audio mix." Buttons: primary "Download WebVTT", secondary "Copy".
   b. "Audio mix (optional)": a labeled select "Voice" (Matthew, Standard), a checkbox "Lower original audio under descriptions", a read-only line "Extended pauses: 1 cue, 1.2 s total". A secondary button "Create audio mix" and a Planned chip with the text "Planned".
   c. "Embed snippet": a labeled code block with a small HTML snippet using a video element, a captions track and a link to the WebVTT, a "Copy snippet" button, and the sentence "This package supports a WCAG 1.2.5 workflow. It does not certify the video as conformant."
4. A "Included cues" table: columns # , Window, Status, Result. Only Approved and Extended cues are listed. Draft and Rejected are listed separately under "Not exported" with the reason.

STATES: Preparing over 200 ms shows a skeleton of the code block. Failed export shows mono code E_EXPORT_BLOCKED and the plain message "Export is blocked because approved cues are Unplaced." with a link to the cue.
KEYBOARD: Standard Tab order. Copy buttons announce "Copied" in a polite live region.
Do not add a share-to-social row, download counts, or a celebration after export.
```

### S10 Audit log

Route `/app/[projectId]/audit`.

```text
Design the Ghost Narrator audit log, an append-only history of decisions, desktop 1280 px, dark theme.

TOKENS
Dark: page #121110, panel #1b1917, raised #24211e, hairline #34302b, text #ede6d6, secondary #b5ad9d, tertiary #948c7d. Light: page #fbf8f1, panel #eee9dd, hairline #d6cfbf, text #1d1a16, secondary #4f483e.
Accent only for the primary button, focus ring and playhead: dark #e0a458 with text #1a1307, light #8f5c0c with text #fffaf0. Green #7fb58a approved, red #d9776b rejected, blue-grey #8fa3b8 system actions.
Fonts: IBM Plex Sans UI, IBM Plex Mono with tabular numerals for times, ids and codes.
Shape: 1px hairlines, no shadows, radius 2px chips, 4px controls, 4px grid, rows 40 px. Sentence case. No em dashes, no en dashes, no emoji.

REGIONS
1. Header, project secondary nav (Audit log current), h1 "Audit log". A sentence: "Records are append-only. Nothing here can be edited or deleted."
2. Filter row: labeled select "Actor" (All, You, System), select "Action" (All, Approve, Reject, Edit, Extend, Restore, Gap correction), a date range, and a button "Export log as JSON".
3. A dense table with sticky header, columns: Time (mono), Actor, Action, Cue, From, To, Detail. Rows (sample data):
   - 14:32:08 | You | Approve | Cue 1 | Draft | Approved | Approved by you
   - 14:32:41 | You | Approve | Cue 2 | Draft | Approved | Approved by you
   - 14:33:19 | You | Extend | Cue 4 | Approved | Extended | Extended pause of 1.2 s
   - 14:34:02 | You | Reject | Cue 6 | Draft | Rejected | Reason: guesses at what a character thinks
   - 14:30:11 | System | Draft | Cue 3 | none | Draft | Model id and prompt version recorded
   The System actor never shows Approved, Extended or Rejected as a result. Newest first. Actor and action use words, with a small icon, system rows use blue-grey.
4. A row detail drawer on Enter (right side, 24 rem, hairline) with the full record: record id in mono, actor, time, before and after text for edits as a two-column diff using plus and minus words in addition to color.

STATES: Empty: "No decisions yet. Decisions you make in the Studio appear here." Loading over 200 ms: skeleton rows. Error: "We could not load the log." with Retry.
KEYBOARD: Up and Down move rows, Enter opens details, Esc closes the drawer. The command palette is Not planned (UD-014).
Do not add charts, activity sparklines, or avatars.
```

### S11 Settings

Route: dialog from the Studio header.

```text
Design the Ghost Narrator settings dialog, desktop 1280 px, dark theme, opened over the cue review workspace with a flat dimmed backdrop.

TOKENS
Dark: page #121110, panel #1b1917, dialog #2b2825, hairline #34302b, strong border #7a7266, text #ede6d6, secondary #b5ad9d. Light: page #fbf8f1, dialog #ffffff, hairline #d6cfbf, strong border #857c6b, text #1d1a16, secondary #4f483e.
Accent only for the primary button, focus ring and playhead: dark #e0a458 with text #1a1307, light #8f5c0c with text #fffaf0. Green #7fb58a success, red #d9776b error.
Fonts: IBM Plex Sans UI, IBM Plex Mono with tabular numerals for values and units.
Shape: 1px hairlines, no shadows, radius 6px dialog, 4px controls, 4px grid. Sentence case. No em dashes, no en dashes, no emoji.

DIALOG (640 px wide, role dialog, two panes: a left vertical tab list 160 px, a right form)
Tabs: Voice, Timing, Appearance, Keyboard.
Voice tab (shown): labeled select "Voice" with Matthew (Standard) and Joanna (Standard); a "Play sample" secondary button; a labeled slider "Speaking rate" 0.8 to 1.4, value "1.0x" in mono, with the explanation "Changing the rate re-measures every cue and may change which cues fit."
Timing tab (describe in a second frame): number input "Placement tolerance" with value "2.0 s" (default), number input "Pause budget per pause" with value "8 s", number input "Pause budget per project" with value "60 s", each with helper text and the error text "Enter a value between 0 and 60." on invalid input. Banner: "Automatic speech detection can miss quiet speech, music or effects. You remain responsible for checking placement."
Appearance tab: radio group Theme (Dark, Light, System), a checkbox "Reduce motion" with the note "Follows your system setting by default."
Keyboard tab: a checkbox "Single-key shortcuts" with the note "Turn off if keys conflict with your assistive technology." and a link "Show the keyboard map".
Footer: secondary "Cancel" (Esc), primary "Save settings", and a text status "Saved" in a polite live region after saving.

STATES: Dirty state shows "Unsaved changes" beside the buttons. Invalid values block saving with the field-level error and focus moves to the first invalid field.
KEYBOARD: Arrow keys move between tabs, Tab moves into the panel, Esc closes and returns focus to the Settings button.
Do not add a profile photo, plan badge, or a billing tab.
```

### S12 Empty, error and offline states

Route: shared patterns.

```text
Design a sheet of Ghost Narrator system states, desktop 1280 px, dark theme, as six labeled frames on one page (each frame is a 6 px radius bordered region, 400 px wide, with a mono label above it).

TOKENS
Dark: page #121110, panel #1b1917, raised #24211e, hairline #34302b, text #ede6d6, secondary #b5ad9d, tertiary #948c7d. Light: page #fbf8f1, panel #eee9dd, hairline #d6cfbf, text #1d1a16, secondary #4f483e.
Accent only for the primary button, focus ring and playhead: dark #e0a458 with text #1a1307, light #8f5c0c with text #fffaf0. Red #d9776b errors, blue-grey #8fa3b8 info, green #7fb58a success.
Fonts: IBM Plex Sans UI, IBM Plex Mono with tabular numerals for error codes.
Shape: 1px hairlines, no shadows, no illustrations, radius 2/4/6px max, 4px grid. Sentence case. No em dashes, no en dashes, no emoji.

FRAMES
1. Empty project list: heading "No projects yet", "A project is one clip and its description track.", primary "Open the demo clip", secondary "Upload a video".
2. Empty cue list during analysis: "No drafts yet. Stage 3 of 7, Title cards, is running."
3. Empty cue list after analysis: "Analysis finished with no drafts." and a list of the stage errors with mono codes.
4. Error with code: red-bordered panel, warning triangle icon with the word Error, mono code E_FFMPEG, text "A video processing step failed at Shots. Your project is unchanged.", buttons "Retry" and "Copy error details". Never show a stack trace, raw model output, or a file path.
5. Offline banner: full-width strip with an info icon: "You are offline. Changes you made are saved on this device and will be sent when you reconnect." Cue text being edited stays in the field.
6. Partial result: "5 of 6 cues drafted. Shot 6 failed with E_VISION_INVALID." with "Retry shot 6" and "Continue without it".
Also include one loading frame for operations over 200 ms: a skeleton of three 56 px cue rows with aria-busy and the text "Loading cues" visible to screen readers only.

INTERACTIONS: Retry buttons focus the region they refreshed. Errors are announced in an assertive live region, successes in a polite one.
Do not add cartoon ghosts, sad-face icons, or humor in error copy.
```

### S13 About and Kiro evidence

Route `/about`.

```text
Design the Ghost Narrator About page with a Kiro evidence section, desktop 1280 px, dark theme. It is an honest reading page, not a marketing page.

TOKENS
Dark: page #121110, panel #1b1917, raised #24211e, hairline #34302b, text #ede6d6, secondary #b5ad9d, tertiary #948c7d. Light: page #fbf8f1, panel #eee9dd, hairline #d6cfbf, text #1d1a16, secondary #4f483e.
Accent only for the primary button, focus ring and playhead: dark #e0a458 with text #1a1307, light #8f5c0c with text #fffaf0. Green #7fb58a for Done, blue-grey #8fa3b8 for Planned.
Fonts: Newsreader for the h1 only, IBM Plex Sans body 16 px, IBM Plex Mono with tabular numerals for file paths and ids.
Shape: 1px hairlines, no shadows, radius 2/4/6px max, 4px grid, reading column 680 px with a sticky 200 px table of contents on the left. Sentence case. No em dashes, no en dashes, no emoji.

CONTENT (in this order)
1. h1 "About Ghost Narrator" (Newsreader 44 px). Intro paragraph: what audio description is and what the studio does, in four plain sentences.
2. "Method": the four steps (Draft, Review, Place, Export) as a numbered list and the review gate rule: no description is published without a person approving it.
3. "Limits": a plain list. Automatic speech detection can miss quiet speech, music or effects. The studio supports a WCAG 1.2.5 workflow and does not certify conformance. Short clips only, 60 to 180 seconds. Browsers do not natively support description tracks, so playback uses the studio's own player.
4. "Built with Kiro": a table with columns Feature, Where it is specified, Kiro artifact, Status. Use these rows and no others, with the status as a chip (Done or Planned) and no numbers:
   - Requirements and design for the whole product | .kiro/specs/ghost-narrator | Spec | Done
   - Studio behavior and screens | .kiro/specs/booth-studio | Spec | Done
   - Domain types for cues and decisions | core/src/index.ts | Code | Done
   - Hooks that run checks on save | .kiro/hooks | Hook | Done
   - Steering for writing, accessibility and honesty | .kiro/steering | Steering | Done
   - Scheduler | .kiro/specs/ghost-narrator | Property test | Planned
   - Analysis pipeline | .kiro/specs/ghost-narrator | Spec to code | Planned
   - Studio application | .kiro/specs/booth-studio | Spec to code | Planned
   Under the table: "Property tests: not run yet" and "Hook log: not recorded yet", each as plain text with a link target noted as the evidence folder, because no evidence exists yet.
5. "Sources": a list of cited facts with links, for example the Nosferatu public-domain status.
6. Footer.

STATES: Planned rows are visibly different (dashed chip outline) from Done rows (solid). No progress percentage anywhere.
KEYBOARD: Table of contents links move focus to headings, headings have visible anchors on focus.
Do not add team photos, a roadmap graphic with dates that do not exist, awards, or a counter of lines of code.
```

### S14 Usher CLI terminal output

Not a web route. Output of the Usher command line tool.

```text
Design a specification sheet for the output of the Usher command line tool, as a single page, 1280 px wide, dark theme, showing each terminal output as a monospace panel. Usher scans a codebase for video elements that have no description track.

TOKENS
Dark: page #121110, panel #1b1917, raised #24211e, hairline #34302b, text #ede6d6, secondary #b5ad9d. Light: page #fbf8f1, panel #eee9dd, hairline #d6cfbf, text #1d1a16, secondary #4f483e.
Accent for the focus ring only here: dark #e0a458, light #8f5c0c. Red #d9776b for error severity, green #7fb58a for a clean run, blue-grey #8fa3b8 for hints.
Fonts: IBM Plex Mono for every terminal panel with tabular numerals, IBM Plex Sans for the surrounding labels at 14 px.
Shape: 1px hairlines, no shadows, no window chrome, no traffic-light dots, radius 4px, 4px grid. Sentence case labels. No em dashes, no en dashes, no emoji.

PANELS (each has a plain sans label above it, the panel is a flat #1b1917 box with a hairline, text 13 px mono)
1. Text findings:
src/pages/Home.tsx:42:7  error  video-description-track  This video has no description track or documented alternative.
  hint: Browsers do not natively support <track kind="descriptions">. Add a described version or a playback fallback.
src/components/Hero.tsx:18:5  error  video-description-track  This video has no description track or documented alternative.
  hint: Browsers do not natively support <track kind="descriptions">. Add a described version or a playback fallback.

2 findings in 2 files. Exit code 1.
2. Clean run: "No videos without a description track or documented alternative found." then "This checks markup, not description quality." and "Exit code 0."
3. JSON output (--json): an array with file, line, column, rule, severity, hint for one finding.
4. Usage error: "usage: usher lint [paths...] [--json]" and "Exit code 2."
5. A legend table: Exit code 0 clean, 1 findings with severity error, 2 usage or I/O error. Color is optional and off when NO_COLOR is set or output is not a terminal; severity words always appear.
Show the error word in red with the text "error" always present, the file path in primary text, and hints in blue-grey. Add a note: "Output never says compliant, conformant or passes WCAG. Usher never writes to scanned files."
Do not add ASCII art banners, spinners, a fake prompt with a username, or emoji status marks.
```

### S15 Mobile review view

Route `/app/[projectId]` at 390 px.

```text
Design the Ghost Narrator mobile review view at 390 by 844 px, dark theme, as three frames side by side: list, cue detail, and Listen entry. Reflow must work down to 320 px with no horizontal scroll.

TOKENS
Dark: page #121110, panel #1b1917, raised #24211e, hairline #34302b, text #ede6d6, secondary #b5ad9d, tertiary #948c7d. Light: page #fbf8f1, panel #eee9dd, hairline #d6cfbf, text #1d1a16, secondary #4f483e.
Accent only for the primary button, focus ring, selected-row bar and playhead: dark #e0a458 with text #1a1307, light #8f5c0c with text #fffaf0. Green #7fb58a approved, red #d9776b rejected or unplaced.
Fonts: IBM Plex Sans UI 14 px, IBM Plex Mono with tabular numerals for timecodes.
Shape: 1px hairlines, no shadows, radius 2/4/6px max, 4px grid, touch targets at least 44 px. Sentence case. No em dashes, no en dashes, no emoji.

FRAME 1, list (single column, order: video, summary, cue list)
Compact header 48 px with a back arrow labeled "Projects", the project name truncated with an expand control, a menu button. Video 16:9 with a timecode. Summary line: "6 cues. 2 Placed, 1 Extended, 1 Unplaced, 1 Draft, 1 Rejected." Filter as a horizontally scrollable radio group inside its own container. Cue rows with the same content as the desktop list, text wrapping fully, status chip and mono window on a second line. Sticky bottom bar 56 px with Approve (primary), Reject, Edit and a "More" button for Extend and Listen. The timeline is hidden behind a "Show timeline" button; a "Show as list" text equivalent is available.
FRAME 2, cue detail (full screen sheet)
Title "Cue 3, Draft". The cue text in a labeled textarea, window, confidence "Medium, 0.74", critic findings, and the same actions as buttons at least 44 px tall, full width, stacked, primary first. A "Back to cues" button.
FRAME 3, Listen entry
Start screen with primary button "Start listening", a sentence "Listen mode plays the description track with the original audio. Close your eyes if you like." and a toggle "Show video".

INTERACTIONS: Swipe is never the only way to do anything. No gesture without a button. Reduced motion respected. Status changes show "Saving" and then the server result.
KEYBOARD (external keyboard): same map as desktop, Space, J, K, L, A, R, E, X, M, [, ], ?, Esc. The command palette (Ctrl or Cmd+K) is Not planned (UD-014).
Do not add a bottom tab bar with five icons, a floating action button, or pull-to-refresh animation.
```

## 4. Iteration prompts

Use one at a time on a generated screen. Each assumes the master prompt is in the project.

| Goal | Prompt |
|---|---|
| Tighten density | `Make this screen denser without shrinking text below 12 px. Reduce vertical padding in rows to 8 px, keep rows at 56 px where they hold three lines, remove any empty band taller than 48 px, and keep the 4 px grid.` |
| Fix contrast | `Check every text and background pair. Body text must be at least 4.5:1 and borders, focus rings and icons at least 3:1 in both themes. Use only the hex values in the token table. Raise tertiary text to the secondary text color where it fails.` |
| Hover and focus states | `Add visible hover, focus and pressed states to every interactive element. Focus is a 2 px ring in the accent color with a 2 px offset. Hover changes the surface one step, not the color family. Pressed uses the next darker accent.` |
| Reduce decoration | `Remove every gradient, glow, shadow, blur, decorative icon, icon-in-circle tile and background pattern. Separate regions with 1 px hairlines. Keep only icons that carry status or playback meaning.` |
| Responsive | `Show this screen at 390 px and 320 px. Stack panes in the order video, summary, cue list, inspector. Keep targets at least 44 px for primary actions, no horizontal scroll of the main content, and let text wrap instead of truncating.` |
| Replace generic copy | `Replace all generic copy with specific copy about audio description and the Nosferatu sample content. Remove stock phrases (unlock, frictionless, supercharge, elevate, welcome back). Use sentence case. Do not use em dashes, en dashes or emoji.` |
| Remove AI tells | `Remove uppercase letter-spaced labels except one per region. Make all radii 2, 4 or 6 px. Replace any row of identical cards with a list or table. Delete any statistic, badge or claim that is not in the sample data.` |
| Light theme | `Render this screen in the light theme using only the light column of the token table. Keep the same layout. Amber becomes #8f5c0c with text #fffaf0. Check contrast again.` |
| Status without color | `Make sure every status and result shows a word and an icon as well as color. Draft is a dashed outline with a dashed circle. Approved a check. Rejected a cross. Extended pause bars. Unplaced a warning triangle.` |
| Fix timecodes | `Show every timecode as HH:MM:SS:FF in IBM Plex Mono with tabular numerals, at 24 frames per second, aligned in columns, with the word "to" between a start and an end.` |

## 5. Post-generation QA checklist

Run this on every exported screen. Record the result next to the export. A failed item is fixed with an iteration prompt or by hand in the code.

**Tokens and identity**

- [ ] Every color is in `tokens.css`. No lime, no purple, no blue gradient, no second accent.
- [ ] Amber appears only on the primary action, focus ring, playhead, selected-row bar and Extended pause.
- [ ] Fonts are Newsreader (display only), IBM Plex Sans and IBM Plex Mono. No Inter, no JetBrains Mono.
- [ ] Radii are 2, 4 or 6 px. No pills, no shadows, no blur.
- [ ] Both themes exist and look equally finished.

**Content**

- [ ] Sample content matches `ui.md` section 17. No lorem ipsum, no invented numbers, no filler statistics.
- [ ] No em dashes, no en dashes, no emoji in any text. Run `npm run style:check` on the exported `code.html` if you commit it.
- [ ] Status words are exactly Draft, Approved, Rejected, Extended, Placed, Unplaced.
- [ ] The honest claim is word for word where it appears, and nothing says compliant, conformant or passes WCAG.
- [ ] Planned features are labeled Planned. Property test and hook evidence reads "not run yet" or "not recorded yet" unless real evidence exists.

**Interaction and accessibility**

- [ ] Keyboard map on S05 matches `ui.md` section 16.
- [ ] Every interactive element has a visible focus state. The skip link is first.
- [ ] One h1, landmarks present, labels visible above inputs.
- [ ] Status is never color alone.
- [ ] Layout reflows at 320 px.

**Does it look generated? Answer each honestly.**

1. Squint at the screen. Is there a glow, gradient or bright accent color that draws the eye before the content does? If yes, fail.
2. Could this layout be a screenshot of a different product with the text swapped? If yes, add a product-specific region (cue list, timeline, inspector) or fail.
3. Are there three or more identical cards in a row? If yes, replace them with a list or table.
4. Count uppercase labels. More than one per region fails.
5. Does any number, name or claim exist only to fill space? Delete it.
6. Does it read like a tool someone would use for eight hours? If it reads like a landing page for a tool, it fails for the studio screens.
7. Is each state (empty, loading, error, offline) designed, or only the happy path?

Then run the audit in `ghost-narrator-ui/UI_AUDIT_PROMPT.md` against the implemented React screens, not the Stitch exports.

## 6. Mapping from Stitch screens to React components and routes

The routes below exist in `apps/booth`, except S11, which has no route of its own (`/settings` redirects to `/app`, `apps/booth/src/flat-routes.ts:18`). S12 is shared components, and its reference page is at `/states` (`apps/booth/app/states/page.tsx`, `ui.md` section 4). The design shows S11 as a dialog in the Studio header, but `apps/booth` has the voice and rate settings as an inline section in `StudioView.tsx`, not a dialog. The design shows S12 as shared state components, and `EmptyState`, `ErrorPanel` and `Skeleton` do not exist in `apps/booth`. S14 is terminal output. The table below gives it no route (`none (terminal)`), but ghost-narrator-ui/ui.md section 4 lists /usher for S14. `apps/booth/app/usher/page.tsx` shows the same output as text. The Status column is the 2026-11-12 plan and was not updated. Component names are proposals. `CueList`, `ReviewPanel`, `Timeline`, `StageList`, `ListenMode`, `ExportPanel` and `SiteHeader` exist under these names. `OfflineBanner` exists as a non-exported function in `apps/booth/app/components/shell.tsx`. The other names do not exist under these names yet. Component names are proposals that follow `ui.md` section 5. The owner tasks are the BS-T tasks in `.kiro/specs/booth-studio/tasks.md`. Routes use the Next.js App Router paths from `ui.md` section 4.

| Screen | Stitch name | Route in `apps/booth` | App Router file | React components | Status |
|---|---|---|---|---|---|
| S01 | Landing | `/` | `app/page.tsx` | `SiteHeader`, `ClaimBlock`, `StepList`, `StatusList`, `ThemeSwitch` | Planned (placeholder page exists) |
| S02 | Project library | `/app` | `app/app/page.tsx` | `ProjectTable`, `ProjectToolbar`, `DemoHint` | Planned |
| S03 | New project | `/app` | `app/app/page.tsx` (panel or dialog) | `UploadPanel`, `DemoClipPicker`, `LimitsTable` | Planned |
| S04 | Analysis in progress | `/app/[projectId]` | `app/app/[projectId]/page.tsx` | `StageList`, `VideoPlayer`, `DraftsEmpty` | Planned |
| S05 | Cue review workspace | `/app/[projectId]` | `app/app/[projectId]/page.tsx` | `CueList`, `CueRow`, `StatusBadge`, `ReviewPanel`, `Timeline`, `TimelineTextEquivalent`, `VideoPlayer`, `ScheduleSummary`, `CommandPalette`, `KeyboardMap`, `ProofCounter` | Planned |
| S06 | Cue edit and reject | `/app/[projectId]` | same page | `ReviewPanel`, `InlineEditor`, `RejectDialog`, `Toast` | Planned |
| S07 | Review gate dialog | `/app/[projectId]` | same page | `ApproveAllDialog` | Planned |
| S08 | Listen mode | `/app/[projectId]?mode=listen`, `/demo?mode=listen` | same pages, `mode` query parameter | `ListenMode`, `TranscriptList` | Planned |
| S09 | Export | `/app/[projectId]/export` | `app/app/[projectId]/export/page.tsx` | `ExportPanel`, `VttPreview`, `EmbedSnippet` | Planned |
| S10 | Audit log | `/app/[projectId]/audit` | `app/app/[projectId]/audit/page.tsx` | `AuditTable`, `AuditDrawer` | Planned |
| S11 | Settings | dialog in the Studio header | same page | `SettingsDialog` | Planned |
| S12 | System states | shared | components used by every route | `EmptyState`, `ErrorPanel`, `OfflineBanner`, `Skeleton` | Planned |
| S13 | About and Kiro evidence | `/about` | `app/about/page.tsx` | `EvidenceTable`, `SourcesList` | Planned |
| S14 | Usher CLI output | none (terminal) | `apps/usher/src/index.ts` output formatter | text and JSON formatters | Planned |
| S15 | Mobile review | `/app/[projectId]` below 640 px | same page, responsive | `MobileActionBar`, `CueSheet` | Planned |

Rules when turning an export into code:

1. Take structure, spacing and copy from the export. Replace every color, font and radius with the `tokens.css` variable or the Tailwind theme name from the `@theme inline` block.
2. Scheduler, lifecycle and WebVTT logic come from `@ghost-narrator/core`. The UI does not reimplement them.
3. Do not mark a screen Done in this table until the route exists and `UI_AUDIT_PROMPT.md` has been run against it.
