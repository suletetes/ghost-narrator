# UI design spec, part A: identity, tokens, layout

Part of the UI design specification. Index: `04-ui-design-spec.md`. Components: `04b-ui-components.md`. Screens: `04c-ui-screens.md`. Journeys, copy and acceptance: `04d-ui-journeys-and-acceptance.md`. The index is the last file added, so these names are not links in this part.

**Status:** describes the repository as it was on 2026-11-12. "Today" in this file means that date. "No Stitch export exists" was true then; the `stitch_ghostnarrator/` export folder was added later (see `04-ui-design-spec.md` section 1.3).

**Citation note on removed files:** Paths under `ghost-narrator-ui/` below describe the 2026-11-12 repository. That folder was later removed, so those paths are historical and not readable sources. The current source for visual identity is `docs/adr/0009-visual-identity.md` with the `--gn-*` tokens in `tokens.css` at the repository root. The UI design spec index is `docs/audit-2026/04-ui-design-spec.md`. `ghost-narrator-ui/STITCH_PROMPT.md` was a Stitch screen prompt pack and has no replacement in the repository; it was removed with the `stitch_ghostnarrator/` export folder.

This part is written as instructions to a design and implementation agent. It builds on ADR 0009 and `ghost-narrator-ui/DESIGN.md`. It keeps their palette and rules and says so wherever it adds a token or changes a value. Nothing here edits `ghost-narrator-ui/tokens.css` or `apps/booth/app/tokens.css`. Section 16 lists exactly what a token commit must change, so that `npm run tokens:check` and `npm run ui:contrast` stay green when someone does it.

Contrast ratios in this part are computed from the hex values in `ghost-narrator-ui/tokens.css` with the WCAG 2 relative luminance formula, by a helper outside the repository. They are truncated to two decimals and never rounded up. They are design-time numbers for tokens, not measurements of a running page, and they are not a conformance claim.

## 1. Rules for this part

1. Use a token name wherever a value exists. A hex value, pixel value or duration that is not in this part or in `tokens.css` is a defect.
2. Every color pair a component uses must appear in section 4 with a passing ratio. A pair that is not listed is not allowed.
3. Text is 4.5 to 1 or better. Control boundaries, focus rings and graphics that carry meaning are 3 to 1 or better. Both themes, every pair.
4. Words carry meaning. Color, icon and pattern support the word (REQ-A11Y-003).
5. Where this part and an older file disagree, this part wins for the new build, and section 17 names the older file to correct.

## 2. Logo and app icon rules

Facts first. No logo, wordmark or app icon exists for Ghost Narrator. A search of the repository found no Gonalink logo and no brand asset of any kind. The file `apps/booth/app/favicon.ico` is a three size ICO file (48 by 48 and 32 by 32 are two of them). No document in the repository describes it as the product mark, its origin is not recorded, and this spec does not rely on it. No Stitch export exists either, so there is no drawn mark to match. Everything below is a rule set for a designer to draw against. It does not describe an existing asset.

### 2.1 The mark

The mark is called the gap mark. It reuses the timeline vocabulary already in DESIGN.md, so the product's symbol is the product's core idea: a description fits in a gap.

| Property | Rule |
|---|---|
| Construction | Two bracket halves facing each other (the Gap icon from DESIGN.md) with a single vertical line between them (the playhead). The line is shorter than the brackets and never touches them |
| Grid | Drawn on a 24 unit square. Brackets are 2 units thick. The playhead line is 2 units thick. The space between each bracket and the line is exactly 3 units |
| Corners | Square ends, 0 radius on the line, 1 unit radius on bracket corners. No rounded caps |
| Fill | Solid. No gradient, no glow, no outline plus fill, no shadow, no cut-out text |
| Color on dark | Brackets in `--gn-text-primary`, playhead in `--gn-accent` |
| Color on light | Brackets in `--gn-text-primary`, playhead in `--gn-accent` (the light theme value) |
| Monochrome | One color, either `--gn-text-primary` on a surface or `--gn-surface-0` on amber. Used for system masks, print, embossing and forced colors |
| Meaning | The amber line is the same amber as the playhead and the primary action. In the mark it means "the moment you act" |
| Never | A ghost silhouette, a sheet or speech bubble, a microphone, a waveform used as decoration, a sound-wave smile, sparkles, a gradient, an outline of a film reel |

Contrast of the mark parts (graphics, 3 to 1 needed): amber playhead on `--gn-surface-0` is 8.64 in the dark theme and 5.34 in the light theme. `--gn-text-primary` brackets on `--gn-surface-0` are 15.17 dark and 16.34 light.

### 2.2 Wordmark

| Property | Rule |
|---|---|
| Text | "Ghost Narrator", two words, sentence case, no logotype tricks |
| Face | IBM Plex Sans 600. The serif is display only (UD-013) and is not used for the wordmark |
| Tracking | 0 |
| Lockup | Mark at 1 times cap height of the wordmark plus 25 percent, wordmark to the right, gap equal to the width of the letter "n" in the wordmark |
| Minimum sizes | Lockup 96 CSS pixels wide on screen. Mark alone 16 CSS pixels |
| Clear space | Half the mark height on all four sides |
| Header use | Mark at 24 pixels with wordmark at `--gn-text-lg`. At widths under 640 pixels the mark appears alone with the accessible name "Ghost Narrator home" |

### 2.3 App icon and favicon set

The icon tile is always the dark theme, whatever the app theme, so it stays recognizable in a tab strip and on a home screen.

| Asset | Size in pixels | Construction |
|---|---|---|
| Favicon, small | 16 and 32 | Mark only, playhead thickened to 3 of 24 units, no wordmark, tile `#121110` (`--gn-surface-0` dark) |
| Favicon, vector | Scalable | The same mark as one vector, brackets in `--gn-text-primary` dark, line in `--gn-accent` dark. No theme switching inside the file |
| Apple touch | 180 | Tile `#121110`, mark at 60 percent of the tile, centered |
| Install icon | 192 and 512 | Same as Apple touch |
| Maskable | 512 | Tile `#121110` extends to the full square. The mark sits inside the central circle of diameter 80 percent of the side (the safe area). Nothing outside it |
| Monochrome | 512 | Mark alone in one color on transparent. For system themed icons |
| Social card | 1200 by 630 | Tile `#121110`, lockup left aligned at 64 pixels margin, claim line under it in Plex Sans 400 at 32 pixels in `--gn-text-secondary`. The claim is the REQ-PRD-004 sentence, shortened only by the owner |
| Launch graphic | See section 15 and `04c-ui-screens.md` | Mark alone, 64 pixels |

Rules for every size: the mark never sits on a photograph, never rotates, never animates except in the launch sweep defined in `04c-ui-screens.md`, and is never shown in a color other than the two above.

### 2.4 What is not decided here

The mark is a rule set, not a drawing. Someone must draw it, test it at 16 pixels, and add the files. Until then the product uses the text "Ghost Narrator" in the header and the scaffold favicon. Do not describe the product as having a logo in copy, the README or a pitch until the files exist in the repository.

## 3. Iconography

Icons exist to support a word, never to replace one.

| Rule | Value |
|---|---|
| Grid | 20 unit square, 16 and 24 pixel renderings |
| Stroke | 1.5 units at 20, scaled linearly. Square caps, mitered joins |
| Fill | None, except the pause bars which are solid |
| Color | Inherits the text color of the word beside it |
| Set | Draft (dashed circle), Approved (check), Rejected (cross), Extended (pause bars), Placed (anchor), Unplaced (warning triangle), Gap (open bracket pair), plus Info (circle with an i), Close (cross), Disclosure (chevron), External link (arrow out of a box), Play, Pause, Skip back, Skip forward, Mute, Download, Search, Settings (sliders) |
| Icon alone | Allowed only for Close and Disclosure. Each has a visible tooltip and an accessible name. Every other icon sits beside a visible word |
| Decorative | `aria-hidden` always. The word is the accessible name |
| Banned | Emoji, filled illustrations, brand logos of other products, icons in circles or tiles, icons used as bullets, animated icons |

## 4. Color

### 4.1 Roles

Values are from `ghost-narrator-ui/tokens.css`. This spec adds no color token. It adds usage rules and the missing contrast coverage (GAP-045).

| Token | Dark | Light | Role |
|---|---|---|---|
| `--gn-surface-0` | `#121110` | `#fbf8f1` | Page, behind the video, splash |
| `--gn-surface-1` | `#161412` | `#f5f1e8` | Panels, timeline lanes, header |
| `--gn-surface-2` | `#1b1917` | `#eee9dd` | Cue rows, inspector, cards |
| `--gn-surface-3` | `#24211e` | `#e5dfd0` | Hover, selected row, inputs, kbd chips |
| `--gn-surface-4` | `#2b2825` | `#ffffff` | Popovers, dialogs, palette, toasts |
| `--gn-border` | `#34302b` | `#d6cfbf` | Hairline between regions. Decorative, never the only boundary of a control |
| `--gn-border-strong` | `#7a7266` | `#857c6b` | Control boundary, dialog edge |
| `--gn-text-primary` | `#ede6d6` | `#1d1a16` | Cue text, headings, body, selected row rail |
| `--gn-text-secondary` | `#b5ad9d` | `#4f483e` | Metadata, help text, placeholder text |
| `--gn-text-tertiary` | `#948c7d` | `#6b6354` | Dense timestamps and counts on surfaces 0 to 2 only |
| `--gn-text-disabled` | `#6b655a` | `#9a9282` | Disabled controls. Exempt, always with a reason in text |
| `--gn-accent` | `#e0a458` | `#8f5c0c` | Primary fill, playing tally, mark playhead |
| `--gn-accent-hover` | `#ebb56c` | `#7d5209` | Primary hover fill |
| `--gn-accent-active` | `#cc9040` | `#6b4507` | Primary pressed fill |
| `--gn-accent-text` | `#e0a458` | `#7d5209` | Links, current step, inline action text |
| `--gn-on-accent` | `#1a1307` | `#fffaf0` | Label on the primary fill |
| `--gn-focus-color` | `#e0a458` | `#7d5209` | Focus ring |
| `--gn-playhead` | `#e0a458` | `#7d5209` | Timeline playhead |
| `--gn-success` / `-bg` | `#7fb58a` / `#1c2a20` | `#2f6b3f` / `#dfeadb` | Approved, Placed, fits |
| `--gn-danger` / `-bg` | `#d9776b` / `#2e1b18` | `#a83a2e` / `#f3ddd8` | Rejected, error, Unplaced, no room |
| `--gn-info` / `-bg` | `#8fa3b8` / `#1b222a` | `#3d5670` / `#dde5ec` | Information, speech lane, Gap |
| `--gn-extended` / `-bg` | `#e0a458` / `#2e2414` | `#7d5209` / `#f3e6cb` | Extended pause, extends by n seconds |
| `--gn-lane-speech` | `#8fa3b8` | `#3d5670` | Speech lane outline and pattern |
| `--gn-lane-readaloud` | `#b5ad9d` | `#4f483e` | Read-aloud lane outline and pattern |
| `--gn-lane-cue` | `#7fb58a` | `#2f6b3f` | Cue lane outline |
| `--gn-lane-pause` | `#e0a458` | `#7d5209` | Pause lane outline and pattern |

Elevation order differs by theme and that is deliberate. In dark, a higher number is lighter and sits higher. In light, surfaces 0 to 3 get darker with number, and surface 4 returns to white because a raised popover on paper reads as a clean sheet. Components name a surface step, never a color, so both themes work.

### 4.2 Meaning assignment

| Meaning | Color | Icon | Word | Where it may appear |
|---|---|---|---|---|
| Act here | Amber (`--gn-accent`) | none | The button label | Primary button fill, playing tally, playhead, focus ring, mark playhead |
| Approved, Placed, Fits | Green (`--gn-success`) | Check, Anchor | Approved, Placed, Fits | Status badge, schedule summary, fit feedback |
| Rejected, error, Unplaced, No room | Red (`--gn-danger`) | Cross, Warning triangle | Rejected, Unplaced, No room, error text | Status badge, banners, field errors, destructive buttons (outline only) |
| Information, Gap, speech | Blue-grey (`--gn-info`) | Info, bracket pair | Gap, Speech, the banner title | Information banners, speech lane |
| Extended pause | Amber (`--gn-extended`) | Pause bars | Extended, Extended pause of 2.4 s, Extends by 1.2 s | Status badge, pause lane, fit feedback. Never a button fill (UD-021) |
| Draft | Secondary text, dashed outline | Dashed circle | Draft | Status badge |

Steering (`.kiro/steering/frontend.md`) says green means only Approved and red means only Rejected and errors. DESIGN.md and ADR 0009 also use them for Placed, Fits and Unplaced. This spec follows DESIGN.md. Placed is a result of an approved cue, Unplaced is an error state of an approved cue, so the colors stay inside the steering intent. The steering sentence should be reworded to match (GAP-049).

Status note, added 2026-11-14. The steering sentence quoted above is out of date. `.kiro/steering/frontend.md` line 26 now gives green to Approved, Placed and fits, and red to Rejected, errors and Unplaced (UD-033). That matches this spec and DESIGN.md, so the rewording this paragraph asks for is done in the steering file. The paragraph above is the 2026-11-12 record.

### 4.3 Allowed pairs: text on surfaces

Every row passes in both themes. These are the only text colors allowed on each surface.

| Foreground | Background | Use | Min | Dark | Light | Result |
|---|---|---|---|---|---|---|
| `text-primary` | `surface-0` | Body and metadata | 4.5 | 15.17 | 16.34 | Pass |
| `text-primary` | `surface-1` | Body and metadata | 4.5 | 14.77 | 15.37 | Pass |
| `text-primary` | `surface-2` | Body and metadata | 4.5 | 14.09 | 14.30 | Pass |
| `text-primary` | `surface-3` | Body and metadata | 4.5 | 12.88 | 13.03 | Pass |
| `text-primary` | `surface-4` | Body and metadata | 4.5 | 11.78 | 17.33 | Pass |
| `text-secondary` | `surface-0` | Body and metadata | 4.5 | 8.46 | 8.50 | Pass |
| `text-secondary` | `surface-1` | Body and metadata | 4.5 | 8.25 | 7.99 | Pass |
| `text-secondary` | `surface-2` | Body and metadata | 4.5 | 7.87 | 7.44 | Pass |
| `text-secondary` | `surface-3` | Body and metadata | 4.5 | 7.19 | 6.78 | Pass |
| `text-secondary` | `surface-4` | Body and metadata | 4.5 | 6.58 | 9.01 | Pass |
| `text-tertiary` | `surface-0` | Dense timestamps, count text | 4.5 | 5.66 | 5.59 | Pass |
| `text-tertiary` | `surface-1` | Dense timestamps, count text | 4.5 | 5.51 | 5.26 | Pass |
| `text-tertiary` | `surface-2` | Dense timestamps, count text | 4.5 | 5.26 | 4.89 | Pass |
| `accent-text` | `surface-0` | Links, current step | 4.5 | 8.64 | 6.42 | Pass |
| `accent-text` | `surface-1` | Links, current step | 4.5 | 8.41 | 6.04 | Pass |
| `accent-text` | `surface-2` | Links, current step | 4.5 | 8.03 | 5.62 | Pass |
| `accent-text` | `surface-3` | Links, current step | 4.5 | 7.33 | 5.12 | Pass |
| `accent-text` | `surface-4` | Links, current step | 4.5 | 6.71 | 6.81 | Pass |
| `text-primary` | `success-bg` | Text inside a banner or badge | 4.5 | 12.05 | 13.97 | Pass |
| `text-primary` | `danger-bg` | Text inside a banner or badge | 4.5 | 13.13 | 13.32 | Pass |
| `text-primary` | `info-bg` | Text inside a banner or badge | 4.5 | 12.90 | 13.61 | Pass |
| `text-primary` | `extended-bg` | Text inside a banner or badge | 4.5 | 12.25 | 14.02 | Pass |
| `text-secondary` | `success-bg` | Text inside a banner or badge | 4.5 | 6.72 | 7.26 | Pass |
| `text-secondary` | `danger-bg` | Text inside a banner or badge | 4.5 | 7.33 | 6.93 | Pass |
| `text-secondary` | `info-bg` | Text inside a banner or badge | 4.5 | 7.20 | 7.08 | Pass |
| `text-secondary` | `extended-bg` | Text inside a banner or badge | 4.5 | 6.83 | 7.29 | Pass |

### 4.4 Allowed pairs: meaning colors

A meaning color is used as text and icon only on the surfaces and backgrounds below. The matching background (`-bg`) is used only for the banner or badge of that meaning.

| Foreground | Background | Use | Min | Dark | Light | Result |
|---|---|---|---|---|---|---|
| `success` | `surface-0` | Meaning word and icon | 4.5 | 7.97 | 6.00 | Pass |
| `success` | `surface-1` | Meaning word and icon | 4.5 | 7.76 | 5.65 | Pass |
| `success` | `surface-2` | Meaning word and icon | 4.5 | 7.41 | 5.25 | Pass |
| `success` | `surface-3` | Meaning word and icon | 4.5 | 6.77 | 4.79 | Pass |
| `success` | `surface-4` | Meaning word and icon | 4.5 | 6.19 | 6.37 | Pass |
| `success` | `success-bg` | Meaning word and icon | 4.5 | 6.33 | 5.13 | Pass |
| `danger` | `surface-0` | Meaning word and icon | 4.5 | 6.10 | 5.98 | Pass |
| `danger` | `surface-1` | Meaning word and icon | 4.5 | 5.95 | 5.62 | Pass |
| `danger` | `surface-2` | Meaning word and icon | 4.5 | 5.67 | 5.23 | Pass |
| `danger` | `surface-3` | Meaning word and icon | 4.5 | 5.18 | 4.77 | Pass |
| `danger` | `surface-4` | Meaning word and icon | 4.5 | 4.74 | 6.34 | Pass |
| `danger` | `danger-bg` | Meaning word and icon | 4.5 | 5.28 | 4.87 | Pass |
| `info` | `surface-0` | Meaning word and icon | 4.5 | 7.27 | 7.16 | Pass |
| `info` | `surface-1` | Meaning word and icon | 4.5 | 7.08 | 6.74 | Pass |
| `info` | `surface-2` | Meaning word and icon | 4.5 | 6.76 | 6.27 | Pass |
| `info` | `surface-3` | Meaning word and icon | 4.5 | 6.17 | 5.71 | Pass |
| `info` | `surface-4` | Meaning word and icon | 4.5 | 5.65 | 7.59 | Pass |
| `info` | `info-bg` | Meaning word and icon | 4.5 | 6.18 | 5.96 | Pass |
| `extended` | `surface-0` | Meaning word and icon | 4.5 | 8.64 | 6.42 | Pass |
| `extended` | `surface-1` | Meaning word and icon | 4.5 | 8.41 | 6.04 | Pass |
| `extended` | `surface-2` | Meaning word and icon | 4.5 | 8.03 | 5.62 | Pass |
| `extended` | `surface-3` | Meaning word and icon | 4.5 | 7.33 | 5.12 | Pass |
| `extended` | `surface-4` | Meaning word and icon | 4.5 | 6.71 | 6.81 | Pass |
| `extended` | `extended-bg` | Meaning word and icon | 4.5 | 6.97 | 5.51 | Pass |

### 4.5 Allowed pairs: primary button

| Foreground | Background | Use | Min | Dark | Light | Result |
|---|---|---|---|---|---|---|
| `on-accent` | `accent` | Primary label | 4.5 | 8.43 | 5.44 | Pass |
| `on-accent` | `accent-hover` | Primary label | 4.5 | 9.96 | 6.54 | Pass |
| `on-accent` | `accent-active` | Primary label | 4.5 | 6.69 | 8.14 | Pass |

### 4.6 Allowed pairs: boundaries, focus and graphics

Minimum 3 to 1. The first group is input and button boundaries, the second is the focus ring in every place a control can sit, the third is the amber tally and the selected row rail, the last is timeline graphics.

| Foreground | Background | Use | Min | Dark | Light | Result |
|---|---|---|---|---|---|---|
| `border-strong` | `surface-0` | Control boundary | 3 | 3.97 | 3.88 | Pass |
| `border-strong` | `surface-1` | Control boundary | 3 | 3.87 | 3.65 | Pass |
| `border-strong` | `surface-2` | Control boundary | 3 | 3.69 | 3.40 | Pass |
| `border-strong` | `surface-3` | Control boundary | 3 | 3.37 | 3.10 | Pass |
| `border-strong` | `surface-4` | Control boundary | 3 | 3.08 | 4.12 | Pass |
| `border-strong` | `success-bg` | Control boundary inside a banner | 3 | 3.15 | 3.32 | Pass |
| `border-strong` | `danger-bg` | Control boundary inside a banner | 3 | 3.44 | 3.17 | Pass |
| `border-strong` | `info-bg` | Control boundary inside a banner | 3 | 3.38 | 3.23 | Pass |
| `border-strong` | `extended-bg` | Control boundary inside a banner | 3 | 3.21 | 3.33 | Pass |
| `focus-color` | `surface-0` | Focus ring | 3 | 8.64 | 6.42 | Pass |
| `focus-color` | `surface-1` | Focus ring | 3 | 8.41 | 6.04 | Pass |
| `focus-color` | `surface-2` | Focus ring | 3 | 8.03 | 5.62 | Pass |
| `focus-color` | `surface-3` | Focus ring | 3 | 7.33 | 5.12 | Pass |
| `focus-color` | `surface-4` | Focus ring | 3 | 6.71 | 6.81 | Pass |
| `focus-color` | `success-bg` | Focus ring inside a banner | 3 | 6.86 | 5.49 | Pass |
| `focus-color` | `danger-bg` | Focus ring inside a banner | 3 | 7.48 | 5.23 | Pass |
| `focus-color` | `info-bg` | Focus ring inside a banner | 3 | 7.35 | 5.35 | Pass |
| `focus-color` | `extended-bg` | Focus ring inside a banner | 3 | 6.97 | 5.51 | Pass |
| `accent` | `surface-0` | Tally and fill edge | 3 | 8.64 | 5.34 | Pass |
| `accent` | `surface-1` | Tally and fill edge | 3 | 8.41 | 5.02 | Pass |
| `accent` | `surface-2` | Tally and fill edge | 3 | 8.03 | 4.67 | Pass |
| `accent` | `surface-3` | Tally and fill edge | 3 | 7.33 | 4.26 | Pass |
| `text-primary` | `surface-3` | Selected row rail | 3 | 12.88 | 13.03 | Pass |
| `text-primary` | `surface-2` | Selected row rail on a card | 3 | 14.09 | 14.30 | Pass |
| `playhead` | `surface-0` | Playhead line | 3 | 8.64 | 6.42 | Pass |
| `playhead` | `surface-1` | Playhead line | 3 | 8.41 | 6.04 | Pass |
| `playhead` | `surface-2` | Playhead line | 3 | 8.03 | 5.62 | Pass |
| `lane-speech` | `surface-1` | Lane outline | 3 | 7.08 | 6.74 | Pass |
| `lane-readaloud` | `surface-1` | Lane outline | 3 | 8.25 | 7.99 | Pass |
| `lane-cue` | `surface-1` | Lane outline | 3 | 7.76 | 5.65 | Pass |
| `lane-pause` | `surface-1` | Lane outline | 3 | 8.41 | 6.04 | Pass |
| `lane-speech` | `surface-2` | Lane outline | 3 | 6.76 | 6.27 | Pass |
| `lane-readaloud` | `surface-2` | Lane outline | 3 | 7.87 | 7.44 | Pass |
| `lane-cue` | `surface-2` | Lane outline | 3 | 7.41 | 5.25 | Pass |
| `lane-pause` | `surface-2` | Lane outline | 3 | 8.03 | 5.62 | Pass |

### 4.7 Banned pairs, with the numbers that justify the ban

| Foreground | Background | Dark | Light | Rule |
|---|---|---|---|---|
| `--gn-text-tertiary` | `--gn-surface-3` | 4.80 | 4.46 | Fails 4.5 in the light theme. Banned. This catches placeholder text in inputs, which sit on surface 3 |
| `--gn-text-tertiary` | `--gn-surface-4` | 4.40 | 5.93 | Fails 4.5 in the dark theme. Banned in dialogs, popovers and toasts |
| `--gn-text-tertiary` | `--gn-success-bg` | 4.50 | 4.78 | Dark value sits exactly on the limit. Banned in banners and badges |
| `--gn-text-tertiary` | `--gn-danger-bg` | 4.90 | 4.56 | Margin under 0.1 in light. Banned in banners and badges |
| `--gn-accent` as text | `--gn-surface-3` | 7.33 | 4.26 | Fails 4.5 in the light theme. The fill token is never text. Use `--gn-accent-text` |
| `--gn-text-disabled` | `--gn-surface-1` | 3.17 | 2.73 | Exempt for disabled controls, which always show their reason in text. It never carries information |
| Any meaning color | A different meaning's background | not used | not used | Banned by meaning, not by ratio. A red word never sits on a green tint |
| Any text | Over the video picture | not used | not used | Banned. Controls and captions never overlay the picture (section 15.3) |

Placeholder text is therefore `--gn-text-secondary`, not tertiary. This is the one usage change that follows from the numbers. DESIGN.md says "Dense timestamps, placeholders" for tertiary, so DESIGN.md changes (section 17). Placeholders are also never a label (`ui.md` section 7).

### 4.8 Pairs the existing gate does not cover

`scripts/check-contrast.mjs` checked 58 pairs when this section was written (it now checks 68, after the GAP-045 pairs were added). The pairs in sections 4.3 to 4.6 above that are not among them: meaning colors on surfaces 3 and 4, secondary and primary text on every meaning background, the strong border on surface 4 and on meaning backgrounds, the focus ring on meaning backgrounds, accent as a graphic on surface 3, and the selected row rail. All pass. A token commit should add them to the declared list (GAP-045). The lowest values: danger on surface 4 dark 4.74, danger on surface 3 light 4.77, accent as a boundary on surface 3 light 4.26, border-strong on surface 4 dark 3.08, focus ring inside a banner light 5.23 or better.

## 5. Typography

### 5.1 Families

| Name | Family | Fallback stack | Use |
|---|---|---|---|
| Interface | IBM Plex Sans | `--gn-font-sans` | Everything except the cases below |
| Data | IBM Plex Mono | `--gn-font-mono` | Timecodes, durations in seconds, error codes, ids, shortcut keys, scheduler reasons, file sizes |
| Display | Newsreader | `--gn-font-display` | Home headline and empty-state headings only (UD-013). Nowhere else, including the About title and the Listen mode caption |

### 5.2 Weights

Plex Sans 400 and 600. Plex Mono 400. Newsreader 400. No italics, no other weights, no synthetic bold. The Booth layout today imports Plex Sans 400, Plex Mono 400 and Newsreader 500 (`apps/booth/app/layout.tsx`). The 600 weight and the Newsreader 400 weight are not loaded. Heading styles in this spec therefore cannot render until two imports change (GAP-046). Newsreader 400, not 500, because DESIGN.md says 400 and the large optical size carries enough weight on near-black.

Status note, added 2026-11-14. The two sentences above describe the 2026-11-12 layout. `apps/booth/app/layout.tsx` now imports Plex Sans 600 (line 3) and Newsreader 400 (line 5), so the missing weights are loaded and the font import change in section 16, item 6, is done in code. Newsreader 500 is still imported (line 6).

### 5.3 Scale

Sizes are the existing rem tokens. Line heights are existing. This spec adds tracking and a maximum measure. Pixel values assume a 16 pixel root.

| Role | Family and weight | Size | Line height | Tracking | Measure | Use |
|---|---|---|---|---|---|---|
| Display | Newsreader 400 | 2.75rem (44) | 1.2 (52.8) | -0.01em | 22ch | Home headline, empty-state headings |
| Heading 1 | Plex Sans 600 | 2rem (32) | 1.2 (38.4) | 0 | 32ch | Page title, one per view |
| Heading 2 | Plex Sans 600 | 1.5rem (24) | 1.2 (28.8) | 0 | 40ch | Region titles |
| Heading 3 | Plex Sans 600 | 1.25rem (20) | 1.2 (24) | 0 | 48ch | Panel titles, dialog titles |
| Body | Plex Sans 400 | 1rem (16) | 1.5 (24) | 0 | 72ch | Paragraphs, form text |
| Body small | Plex Sans 400 | 0.875rem (14) | 1.5 (21) | 0 | 72ch | Metadata, help text, table cells, status badge words |
| Cue text | Plex Sans 400 | 1.0625rem (17) | 1.65 (28.05) | 0 | 66ch | Cue text in rows, editor, Listen caption |
| Cue text, compact density | Plex Sans 400 | 0.9375rem (15) | 1.5 (22.5) | 0 | 66ch | Cue rows in compact density only |
| Data | Plex Mono 400 | 0.875rem (14) | 1.5 (21) | 0 | none | Timecodes, codes, key names |
| Data large | Plex Mono 400 | 1.125rem (18) | 1.2 (21.6) | 0 | none | Listen mode current time, export counts |
| Micro-label | Plex Sans 600 uppercase | 0.75rem (12) | 1.5 (18) | +0.06em | one line | Lane names, audit table headers, keyboard hint strip only (UD-013) |

### 5.4 Rules

1. Body text and any text that carries essential information is never below 14 pixels. The 12 pixel micro-label carries nothing essential: lane names are repeated in the text equivalent, table headers are repeated in the accessible table, hint-strip keys are repeated in the keyboard map.
2. The status badge word is 14 pixels at weight 600, not a micro-label. A badge word is essential information.
3. Numbers: tabular numerals everywhere a number can change or be compared: timecodes, durations, counts, confidence, file sizes, table columns. Proportional numerals only in running prose.
4. Timecode shows hours, minutes and seconds in `--gn-text-primary` and the frame or millisecond field in `--gn-text-secondary`. Both are allowed on surfaces 0 to 4, so a selected row keeps the contrast.
5. Cue text is the biggest body text in the studio on purpose. A describer reads it for hours.
6. Long cue text wraps. It is clamped to three lines in a row with a "Show more" button and never truncated with an ellipsis alone.
7. Headings are sentence case. No heading is a sentence with a period.
8. Text is left aligned. Centered text appears only in the launch screen, the Home headline and empty states, and is capped at 32ch.
9. Text resize to 200 percent must not clip or overlap. Line heights are unitless for that reason.
10. Links are underlined, in `--gn-accent-text`, and a visited state is not styled. Underline offset 3 pixels, thickness 1 pixel, 2 pixels on hover.

### 5.5 Time and number display rules (GAP-054, GAP-021)

| Value | Format | Example |
|---|---|---|
| Position in a clip with a recorded constant frame rate | `HH:MM:SS:FF` | `00:00:12:10` |
| Position when the frame rate is not recorded or varies | `HH:MM:SS.mmm` | `00:00:12.417` |
| Duration of a cue or pause | Seconds with one decimal and a space before the unit | `3.2 s` |
| Duration of a clip | `M:SS` under an hour, `H:MM:SS` from one hour | `2:41` |
| Decision time in the inspector | 24 hour local time, then the zone abbreviation | `14:32 WAT` |
| Decision time in the audit log | Local date `YYYY-MM-DD`, local 24 hour time, zone abbreviation. A tooltip and the JSON export carry UTC | `2026-11-14 14:32 WAT` |
| File size | Binary prefixes written as MB and GB with one decimal | `412.6 MB` |
| Counts | Digits with a comma as thousands separator | `1,000 runs` |
| Confidence | Label and value | `High, 0.91` |

Drop-frame timecode is not supported. At 29.97 frames per second the display uses the non-drop count and the UI states "Non-drop timecode" in the project details. This is a limit, and it is recorded here so nobody assumes otherwise.

## 6. Spacing

A 4 pixel grid. All spacing is a token.

| Token | Value | Typical use |
|---|---|---|
| `--gn-space-0-5` (proposed) | 2px | Gap between an icon and its word's baseline box, badge inner offset |
| `--gn-space-1` | 4px | Icon to word gap, tight inline gaps |
| `--gn-space-2` | 8px | Between a label and its field, between buttons in a group |
| `--gn-space-3` | 12px | Cue row vertical padding, input padding block |
| `--gn-space-4` | 16px | Panel padding on compact widths, gutter at compact |
| `--gn-space-5` | 20px | Space above a section heading inside a panel |
| `--gn-space-6` | 24px | Panel padding from 768 pixels, gutter from 1024 |
| `--gn-space-8` | 32px | Between regions, page margin at 1280 |
| `--gn-space-10` | 40px | Between page sections |
| `--gn-space-12` | 48px | Page margin at 1920, empty state top offset |
| `--gn-space-16` | 64px | Page top offset on reading pages |
| `--gn-space-20` (proposed) | 80px | Home hero offset |

Rule: inside a component, spacing steps are 4, 8, 12 or 16. Between components, 16, 24 or 32. A value outside the table is a defect. Space is not used to separate rows in a list. A hairline is.

## 7. Radius and borders

| Token | Value | Use |
|---|---|---|
| `--gn-radius-sm` | 2px | Timeline blocks, badges, kbd chips, tally ends |
| `--gn-radius-md` | 4px | Buttons, inputs, cue rows, toasts, banners |
| `--gn-radius-lg` | 6px | Dialogs, palette, popovers. The maximum |

No pill shapes, no circles for avatars or icon tiles, no 8 pixel or larger radius anywhere. Progress and the playhead are square ended.

| Border | Spec |
|---|---|
| Hairline | 1px solid `--gn-border`, between regions and rows. Decorative |
| Control boundary | 1px solid `--gn-border-strong`. Inputs, secondary buttons, checkboxes, radio rings, kbd chips |
| Meaning boundary | 1px solid the meaning color, on banners and badges of that meaning |
| Selected rail | 3px solid `--gn-text-primary` on the left edge of a selected row |
| Playing tally | 3px solid `--gn-accent` on the right edge of the row under the playhead |
| Dashed | 1px dashed `--gn-text-secondary`, Draft badge and empty drop target only |

## 8. Elevation

There are no shadows. Depth is a surface step, a hairline and a scrim.

| Level | Surface | Edge | Used for |
|---|---|---|---|
| E0 | `--gn-surface-0` | none | Page |
| E1 | `--gn-surface-1` | hairline | Header, panels, timeline lanes |
| E2 | `--gn-surface-2` | hairline | Cue rows, inspector sections, cards |
| E3 | `--gn-surface-3` | `--gn-border-strong` for inputs, none for hover and selection | Inputs, hover, selected row, kbd chips |
| E4 | `--gn-surface-4` | `--gn-border-strong` | Dialogs, palette, popovers, tooltips, toasts, menus |
| Scrim | `--gn-surface-0` at 72 percent opacity | none | Behind a dialog or the palette. Flat. No blur |

## 9. Z-index

Existing names stay. Two are proposed for the splash and the skip link.

| Token | Value | Layer |
|---|---|---|
| `--gn-z-base` | 0 | Content |
| `--gn-z-raised` | 10 | Sticky row actions, timeline playhead |
| `--gn-z-header` | 20 | App header |
| `--gn-z-sticky` | 30 | Compact bottom action bar, sticky video |
| `--gn-z-popover` | 40 | Menus, tooltips opened from controls |
| `--gn-z-palette` | 50 | Command palette |
| `--gn-z-dialog` | 60 | Dialogs and their scrim |
| `--gn-z-toast` | 80 | Toast region |
| `--gn-z-tooltip` | 90 | Tooltips |
| `--gn-z-splash` (proposed) | 100 | Launch screen |
| `--gn-z-skip` (proposed) | 110 | Skip link when focused |

## 10. Motion

Motion shows where a thing went. It is never decoration. Durations and curves are tokens.

### 10.1 Durations

| Token | Value | Use |
|---|---|---|
| `--gn-duration-instant` | 60ms | Press feedback |
| `--gn-duration-fast` | 100ms | Hover, focus ring appear, tooltip out, toast out |
| `--gn-duration-base` | 160ms | Panel open, row highlight in, toast in, inspector slide |
| `--gn-duration-slow` | 240ms | Dialog and palette open, theme cross-fade |
| `--gn-duration-snap` | 280ms | A cue block settling into its gap |
| `--gn-duration-splash` (proposed) | 480ms | The one launch sweep |
| Highlight hold | 1000ms | Changed timecode highlight before it fades over `--gn-duration-base` |
| Loading line | 1200ms | One pass of the indeterminate line, linear, looping while busy |
| Skeleton pulse | 1200ms | Opacity between 1 and 0.6, standard curve, looping while busy |
| Tooltip delay | 500ms in, 0ms out | Hover only. Focus shows it with no delay |

### 10.2 Easing

| Name | Control points | Use |
|---|---|---|
| `--gn-ease-standard` | 0.2, 0, 0, 1 | Entrances and most changes |
| `--gn-ease-snap` | 0.3, 0.9, 0.3, 1 | A cue settling into a gap. Overshoots by under 4 percent so it reads as landing |
| `--gn-ease-exit` (proposed) | 0.4, 0, 1, 1 | Anything leaving: dialog close, toast out, panel close. Exits last 60 percent of the matching entrance |
| Linear | none | Loading line, playhead during playback |

### 10.3 Motion catalogue

| Event | Property that moves | Duration | Curve |
|---|---|---|---|
| Hover on a row or button | Background surface step | `--gn-duration-fast` | Standard |
| Press | Background to the pressed step. No scale | `--gn-duration-instant` | Standard |
| Focus ring | Appears, does not animate | 0 | none |
| Inspector open | Opacity 0 to 1 and 12px horizontal shift | `--gn-duration-base` | Standard |
| Dialog open | Opacity 0 to 1 and 8px rise. Scrim fades in | `--gn-duration-slow` | Standard |
| Dialog close | Opacity to 0 | 144ms (60 percent of slow) | Exit |
| Toast in | Opacity and 16px rise from the bottom edge | `--gn-duration-base` | Standard |
| Toast out | Opacity to 0 | `--gn-duration-fast` | Exit |
| Cue settles into gap | Block position on the timeline | `--gn-duration-snap` | Snap |
| Changed timecode | Background highlight in `--gn-info-bg`, hold, fade | 160ms in, 1000ms hold, 160ms out | Standard |
| Theme switch | Cross-fade of background and text colors | `--gn-duration-slow` | Standard |
| Playhead | Position follows the video clock | none, it is data | Linear |
| Launch sweep | The playhead line crosses the bracket pair once | `--gn-duration-splash` | Standard |

No parallax, no scroll-linked animation, no spring physics, no bounce, no looping decoration, no motion on page load other than the launch sweep, and nothing animates at the same time as a screen reader announcement it duplicates.

### 10.4 Reduced motion

When `prefers-reduced-motion: reduce` is set, or the app setting "Reduce motion" is on, every duration token is 0ms (this is already in `tokens.css`) and the substitutions below apply. The app setting can turn reduction on when the system does not request it. It cannot turn it off when the system does.

| Motion | Substitution |
|---|---|
| Hover and press | Immediate background change |
| Inspector, dialog, palette, toast | Appear and disappear in place |
| Cue settles into gap | Block jumps. The changed timecode gets a static 1px `--gn-info` outline for 1000ms. The live announcement is unchanged |
| Loading line | A static dashed line, 1px, `--gn-text-secondary`, plus the word "in progress" |
| Skeleton pulse | Static blocks at 0.8 opacity |
| Theme switch | Immediate |
| Launch sweep | The mark is drawn in its final state. No sweep |
| Playhead | Unchanged. It is data |

## 11. Focus ring

| Property | Value |
|---|---|
| Style | 2px solid `--gn-focus-color` |
| Offset | 2px, outside the element, so the ring is drawn against the surface behind the element |
| Shape | Follows the element's radius |
| Trigger | `:focus-visible` only. Mouse clicks on buttons show no ring. Text fields always show it |
| Contrast | At least 3 to 1 against every surface and every meaning background in both themes. Lowest focus ring value in section 4.6 is 5.23 (light, inside a banner) |
| Rows | A focused cue row shows the ring around the whole row. The row's own selected rail is not the focus indicator |
| Dense cases | Ring may be inset by 2px only inside a scrolling container that would clip it. It is then drawn at offset -2px and stays 2px thick |
| Primary button | The ring is amber and the button is amber. The 2px offset exposes the surface between them, so the ring reads against the surface, not the button |
| Forced colors | The ring becomes the system `Highlight` color. The forced colors rule must come after the base rule in the stylesheet (GAP-047) |
| Skip link | First focusable element, appears at top left on focus at `--gn-z-skip`, surface 4, strong border, 44px high |
| Order | Focus order equals DOM order equals visual order. No positive tabindex anywhere |

## 12. Density modes

Three modes. The setting is stored on the device. The default is Comfortable. A coarse pointer forces Comfortable.

| Property | Comfortable (default) | Compact | Touch (automatic) |
|---|---|---|---|
| Trigger | Default | Settings, or the command palette | `pointer: coarse` media feature. Cannot be turned off |
| Cue row height | `--gn-row-height` 56px minimum | `--gn-row-height-compact` (proposed) 40px minimum | 64px minimum |
| Cue text | 17px / 1.65 | 15px / 1.5 | 17px / 1.65 |
| Row vertical padding | 12px | 8px | 16px |
| Secondary control height | 36px | 32px | 44px |
| Primary control height | 44px | 40px | 48px |
| Table row height | 40px | 32px | 48px |
| Smallest target | 28px | 24px | 44px |
| Panel padding | 24px from 768, 16px below | 16px | 16px |
| Gap between stacked controls | 8px | 4px | 12px |

The 24 pixel minimum target (REQ-A11Y-002) holds in every mode. Compact is for describers on large monitors, it is never the default, and the Home and Export pages ignore it because they are not dense data views.

## 13. Layout grid and breakpoints

### 13.1 Breakpoints

Names, widths and column geometry. Widths are CSS pixels of the viewport. The boundaries 320, 640 and 1024 keep the values in `ui.md` section 8. The old 1280 boundary moves to 1440 and a wide tier is added, because three regions cannot fit at 1280: a 448 pixel list, a 352 pixel inspector, 48 pixels of gutters and 64 pixels of margins leave 368 pixels for the video. At 1440 the video gets 528.

| Name | Range | Columns | Margin | Gutter | Column width at the lower bound | Content max |
|---|---|---|---|---|---|---|
| Compact | 320 to 639 | 4 | 16 | 16 | 60.0 at 320 | none |
| Medium | 640 to 1023 | 8 | 24 | 16 | 60.0 at 640 | none |
| Expanded | 1024 to 1439 | 12 | 24 | 24 | 59.3 at 1024 | none for the studio, 80rem for reading pages |
| Studio | 1440 to 1919 | 12 | 32 | 24 | 92.7 at 1440 | none for the studio, 80rem for reading pages |
| Wide | 1920 and up | 12 | 48 | 24 | 130.0 at 1920 | studio content stops at 2400 and is centered, reading pages 80rem |

The reading pages are Home, About, Export, Audit log, Settings, and error pages. The studio shell fills the viewport. The earlier statement in `ui.md` that all content maxes at 80rem is replaced by this split.

### 13.2 Studio regions by breakpoint

| Range | Layout |
|---|---|
| 320 to 639 | One column in this order: header, sticky video (16:9, full width), schedule summary, status filter, cue list, review panel as a bottom sheet over the list when a cue is open, timeline text list. The timeline graphic is behind "Show timeline". A bottom action bar (64px, `--gn-z-sticky`) holds Approve, Reject, Edit for the selected cue, with the safe-area inset added below it |
| 640 to 767 | One column as above, the review panel docks below the list instead of a sheet |
| 768 to 1023 | Video full width above. Below it two panes of equal width: cue list left, review panel right. 16px between them. The timeline graphic sits under the video, scrollable in time |
| 1024 to 1439 | Two columns. Left: cue list, 28rem (448px), full height. Right: video, then review panel, then timeline, fluid. The review panel appears under the video when a cue is selected and collapses to a one line summary when none is |
| 1440 to 1919 | Three regions. Left: cue list 28rem. Center: video above timeline, fluid with a 480px minimum. Right: review panel 22rem (352px) |
| 1920 and up | As 1440 and wider, plus a fourth docked region on the far right, 22rem, that holds the description transcript while Listen mode or the audit side view is open. Closed by default |

### 13.3 Vertical rhythm

Header 56px. Sub navigation 40px. Schedule summary 48px. Timeline minimum height 168px: ruler 24px, four lanes of 32px each, 16px of padding. Lane height is `--gn-timeline-lane-height` (proposed) 2rem. The video keeps a 16:9 box, never letterboxed with decoration.

### 13.4 Timeline block size (GAP-027)

The timeline is a visual aid with a text equivalent. Blocks are not tab stops. Pointer users hover and click blocks, keyboard users use the cue list and the always-present text equivalent. A block's pointer hit area is padded to at least `--gn-timeline-block-min` (proposed) 1.5rem (24px) in both dimensions by a transparent hit zone, and neighbors never share a hit zone: where two blocks are closer than 24px the nearer pointer position wins. Zoom steps are 1x (fit clip), 2x, 4x, 8x and 16x. At 1x on a 180 second clip drawn 1216px wide a 1 second cue is about 6.8px, drawn at its true width with the padded hit zone. The "Zoom to cue" button in the inspector sets the zoom that makes the selected cue at least 96px wide.

## 14. Native shell token inheritance

No mobile app exists and none is specified (GAP-044). The phone and tablet path today is the responsive Booth in section 13. This table says what any future native shell must inherit so that the work is one design system, not two. It claims no native app and creates no requirement.

| Booth token | Native inheritance rule |
|---|---|
| Colors | Same names and hex values. Dark default, light first class, system follow |
| Type | Same three families bundled with the app. Sizes in density-independent units equal to the CSS pixel values. Text scaling follows the OS up to 200 percent without clipping |
| Spacing, radius | Same 4 unit scale and the same 2, 4 and 6 radii. No larger radii |
| Elevation | Same: surface steps, hairlines, no shadows. No platform blur or vibrancy materials |
| Motion | Same durations and curves. The OS reduce-motion setting maps to the reduced motion table |
| Focus | Same ring for keyboard and switch access. Screen reader focus uses the platform focus indicator in addition |
| Targets | Touch mode values: 44 pixel targets, 64 pixel rows |
| Haptics | None. Haptics are not part of the identity |
| App icon | The set in section 2.3, with the platform's own mask applied to the maskable asset |
| Launch screen | The one in `04c-ui-screens.md`, static only, because native launch screens cannot animate reliably |
| Status words | Identical words. No platform-specific rewording of Draft, Approved, Rejected, Extended, Placed or Unplaced |

## 15. Dark mode and theme behavior

### 15.1 Resolution

| Order | Source | Result |
|---|---|---|
| 1 | The user's stored choice: Dark, Light or System | Applied |
| 2 | System preference when the choice is System or unset | Light if the system prefers light, dark otherwise |
| 3 | Nothing known | Dark |

The theme is resolved before first paint so there is no flash of the wrong theme. A stored choice survives reload and sign-out because it belongs to the device. Changing the system setting while the app is open updates the page when the choice is System.

### 15.2 What is specific to dark

| Rule | Value |
|---|---|
| Floor | The darkest surface is `#121110`. Pure black `#000000` is never used, because a gap between pure black and a lit panel looks like a hole |
| Text ceiling | `#ede6d6` for primary text. Pure white is never used for text, because it vibrates on near-black and costs reading stamina |
| Meaning colors | Lighter, less saturated variants than the light theme (`#7fb58a`, `#d9776b`, `#8fa3b8`). Never reuse the light values in dark or the reverse |
| Amber | `#e0a458` in dark carries 8.64 to 1 on surface 0. In light the same role uses `#8f5c0c` and `#7d5209`, darker, because amber loses contrast on paper |
| Separation | Hairlines at `#34302b` are visible as separation only. Controls use the strong border |
| Images | Frame thumbnails are never dimmed or tinted. A 1px hairline frames them so a dark frame does not vanish into the panel |
| Dialogs | Surface 4 with a strong border on a 72 percent surface 0 scrim. Dark dialogs are the lightest layer, light dialogs are white |

### 15.3 The player stage is always dark

The video stage (video picture plus the control bar below it) uses the dark theme tokens in both themes. Reason: a white frame around footage shifts how the describer judges brightness and contrast, and a dark stage keeps the picture the brightest thing. The control bar sits under the picture, never over it, so nothing overlays the footage or the burned-in captions, and no scrim gradient is needed. In the light theme the stage is a dark rectangle with its own strong border.

### 15.4 What is specific to light

| Rule | Value |
|---|---|
| Paper | Surface 0 `#fbf8f1` is warm. Pure white is surface 4 only |
| Ink | `#1d1a16` for primary text |
| Border | `#857c6b` strong boundary is 3.88 on surface 0, the lowest in the table is 3.10 on surface 3 |
| Accent text | `#7d5209`, 6.42 on surface 0. The fill `#8f5c0c` is 5.34 on surface 0 |
| Tints | Meaning backgrounds are pale tints with their meaning color text at 4.87 to 5.96 |

### 15.5 Forced colors and high contrast

| Element | Behavior in forced colors |
|---|---|
| Text, links | System colors |
| Buttons | 1px border in `ButtonText` even for ghost buttons, so the target is visible |
| Status | The word and the icon remain. Tints vanish and the word carries it |
| Timeline | Lane patterns remain because they are patterns, not color. Outlines use `CanvasText` |
| Focus | `Highlight`, 2px |
| Selected row | The 3px rail remains and uses `Highlight` |
| Playhead | `Highlight`, 2px, with a 1px `Canvas` keyline each side |
| Mark | Monochrome version in `CanvasText` |

### 15.6 Theme control placement

Settings, section Appearance (three choices as a radio group). The command palette command "Switch theme". The header holds no theme toggle, because a header toggle invites accidental changes and adds a control to every page. The skip link and the keyboard map are reachable in every theme.

## 16. Token commit checklist

What must change in the repository to realize this part, in order. This spec does not do it.

1. In `ghost-narrator-ui/tokens.css`, add the proposed non-color tokens: `--gn-space-0-5`, `--gn-space-20`, `--gn-row-height-compact`, `--gn-timeline-lane-height`, `--gn-timeline-block-min`, `--gn-duration-splash`, `--gn-ease-exit`, `--gn-z-splash`, `--gn-z-skip`. No color token is added or changed.
2. Move the forced colors block after the base focus rule (GAP-047).
3. Run `npm run tokens:sync`, then `npm run tokens:check` (the Booth copy must match).
4. Add the pairs from section 4.8 to `scripts/check-contrast.mjs` and regenerate the block in DESIGN.md with `node scripts/check-contrast.mjs --markdown`.
5. Change DESIGN.md: placeholders use secondary text, density modes, breakpoint table, time format table.
6. Change `layout.tsx` font imports to Plex Sans 600 and Newsreader 400 (GAP-046).
7. Run `npm run ui:contrast`, `npm test`, `npm run style:check`.

## 17. Older statements this part replaces

| File and place | Statement | Replaced by |
|---|---|---|
| `ghost-narrator-ui/DESIGN.md` section 2, text table | Tertiary text for "placeholders" | Section 4.7: placeholders use secondary text |
| `ghost-narrator-ui/ui.md` section 8 | Four tiers, three regions at 1280 and up, content max 80rem | Section 13: five tiers, three regions at 1440, split content max |
| `ghost-narrator-ui/ui.md` section 5, Timeline | Blocks are focusable in time order | Section 13.4: blocks are pointer only, the list is the keyboard path |
| `ghost-narrator-ui/ui.md` lines on handles and drag | Handles at block ends | No handles. Gap editing is a form (see `04b-ui-components.md`) |
| `docs/adr/0009-visual-identity.md` | Neutrals from `#121110` to `#1b1917` and two more steps | Section 4.1: five steps from `#121110` to `#2b2825` |
| `.kiro/steering/frontend.md` | Green only for Approved, red only for Rejected and errors | Section 4.2 |
| `ghost-narrator-ui/STITCH_PROMPT.md` | Amber selected row bar, Newsreader on About and Listen caption, uppercase once per region | Sections 5.4 and 7: selected rail in primary text color, serif display only, uppercase in three places |
