# Stitch export audit

**Scope:** the 15 screens in `stitch_ghostnarrator/s01` to `s15` and `stitch_ghostnarrator/ghost_narrator_design_system.md`.
**Checked against:** `ghost-narrator-ui/tokens.css`, `DESIGN.md`, `ui.md` (UD-028 says `ui.md` wins over the Stitch prompts), `docs/adr/0009-visual-identity.md` and `.kiro/steering/{accessibility,frontend,honesty,writing-style}.md`.
**Date:** 2026-11-12. **Reviewer:** automated scan plus a read of every screen.

## How this was measured

- Counts under "Before" come from `git show 71fb8a7:<file>` (the Stitch export as committed) with `grep`.
- Layout checks ran in Chromium headless shell 158.0.8127.18 through Playwright. Each of the 15 screens was loaded at 320, 375, 768, 1024 and 1440 px wide in the dark and light color schemes, 150 loads in all.
- Per load the script recorded horizontal overflow of the document, failed network requests, console errors, and visible links, buttons and fields smaller than 24 by 24 CSS px (REQ-A11Y-002). Visually hidden skip links are excluded.
- The script is not in the repository. Nothing here was measured on a real phone, with a screen reader, or in Safari or Firefox.
- `npm run ui:contrast` covers the token pairs only (68 pairs, 0 failing). Contrast of each screen as composed was not measured.

Result after the fixes: 150 loads, 0 with horizontal overflow, 0 failed requests, 0 console errors, 0 controls under 24 px. I did not record a before-state overflow count, because the export needed the Tailwind CDN and Google Fonts to render at all.

## Findings

Severity: **High** blocks a requirement or misleads a user, **Medium** breaks a rule in `DESIGN.md` or `ui.md`, **Low** is polish. Status: **Fixed** (changed in the screens), **Documented** (kept on purpose, reason given), **Open** (needs an owner decision or Booth work).

| ID | Screen | Location | Problem | Sev | Fix | Status |
| --- | --- | --- | --- | --- | --- | --- |
| SA-001 | All | `<head>` | Tailwind loaded from `cdn.tailwindcss.com` (15 of 15 files). Screens render blank offline and run remote code. | High | Compiled stylesheet `assets/stitch.css`, rebuild steps in `assets/README.txt`. | Fixed |
| SA-002 | All | `<head>` | Fonts and Material Symbols loaded from Google Fonts. | High | Fonts from `@fontsource` (already a Booth dependency). Icons are inline SVG. | Fixed |
| SA-003 | All | Tailwind config | Hex values copied into an inline config in each file, so tokens could drift. | Medium | Config reads `var(--gn-*)`. No hex left in the screens. | Fixed |
| SA-004 | All | Classes | Colors named `dark-*`, fixed to the dark theme. The theme switch did nothing and light theme could not render. | High | Theme neutral names, `tokens.css` linked, `assets/stitch.js` sets `data-theme` and remembers the choice. | Fixed |
| SA-005 | s01, s04, s05, s06, s15 | Video frame boxes | Off-palette `#1a1918` (5 uses) and `#0b0a09` (1). | Medium | `bg-panel` and `bg-surface`. | Fixed |
| SA-006 | s05 | `<style>` | `.hatch-pattern` used raw hex. | Low | Uses `--gn-surface-3` and `--gn-border-strong`. | Fixed |
| SA-007 | s02, s04, s05, s08, s11 | Bars, dots, switch, slider | `rounded-full` (15 uses) and `rounded-lg` (1). Radius cap is 6 px. | Medium | `rounded-chip` (2 px). | Fixed |
| SA-008 | s05, s06, s07, s11 | Scrims, labels | `bg-black` with alpha (10 uses). Black is off palette. | Medium | Flat `.gn-scrim` from `--gn-surface-0`, solid surfaces for labels. | Fixed |
| SA-009 | s04, s12 | Running dot, skeleton, clock | `animate-pulse` (5 uses). The design system bans looping animation. | Medium | Removed. State is carried by the word "Running" and the skeleton labels. | Fixed |
| SA-010 | All | Buttons | `hover:brightness` filters (16 uses). Token `--gn-accent-hover` exists. | Low | `hover:bg-accent-hover`, `active:bg-accent-active`. | Fixed |
| SA-011 | All | Inputs, buttons | `outline-none` and removed focus rings (23 uses) hid the focus indicator on fields. | High | Removed. The global `:focus-visible` rule from `tokens.css` applies. | Fixed |
| SA-012 | All | Text | Text at 8 to 11 px (182 uses). Smallest type token is 12 px. | Medium | 12 px minimum, 13 px became 14 px. | Fixed |
| SA-013 | s02 to s15 | Whole page | No skip link in 13 of 15 screens. | Medium | Skip link added to every screen. | Fixed |
| SA-014 | s06, s07, s11, s12, s14 | Landmarks | No `main` landmark (5 of 15). | Medium | `main#main-content` added. Faux background in s07 and s11 is `aria-hidden`. | Fixed |
| SA-015 | s05 | Body | `select-none overflow-hidden` on the page, panes fixed at 100 vh. Timeline cut off, page could not scroll on small screens. | High | Page scrolls, panes stack below 1024 px and scroll inside on desktop. | Fixed |
| SA-016 | All | `href="#"` | 46 placeholder links. Every navigation was a dead end. | High | Links point to the matching screen. External "Source" link opens with `rel="noopener noreferrer"`. | Fixed |
| SA-017 | s02, s03, s04, s06, s07, s08, s11, s12 | Buttons | Primary buttons did nothing (Open the demo clip, Create project, Cancel analysis, Save, Cancel). | Medium | `data-go` navigates to the next screen. Review gate approve unlocks after the checkbox. | Fixed |
| SA-018 | s02 | Demo panel | Dismiss button did nothing. | Low | `data-dismiss` hides the panel. | Fixed |
| SA-019 | s05 | Filter chips | Chips did not filter. Chip row was clipped (the "Rejected" chip). | Medium | Chips filter the rows, row scrolls horizontally. | Fixed |
| SA-020 | s05, s15 | Filter chips | "Approved (2)" while 3 cues are Approved (cues 1, 2, 5). `ui.md` section 17 says 3. | Medium | "Approved (3)". | Fixed |
| SA-021 | s05 | Toast | "Cue 3 approved" while cue 3 is a Draft in the same screen. | Medium | Toast now reports cue 2. | Fixed |
| SA-022 | s05 | Inspector | Invented model id `vision-desc-v0.2`. Breaks the honesty rule on fabricated evidence. | High | "Model id and prompt version are recorded with each draft". | Fixed |
| SA-023 | s05 | Footer | "Local engine ready" status with a green dot. No engine exists and green is reserved for Approved and Placed. | Medium | "Sample data". | Fixed |
| SA-024 | s07 | Dialog | Asks to approve 2 Draft cues including a "cue 7" in a 6 cue project. Contradicts s05 (one Draft). | High | One Draft cue, with the critic length note on cue 3. Singular wording. | Fixed |
| SA-025 | s10 | Drawer | Cue 6 window `00:01:03:01 to 01:05:16` is malformed. | Medium | `00:01:05:16`. | Fixed |
| SA-026 | s10 | Drawer | Rejected text "frightened by her thoughts" differs from cue 6 in `ui.md` ("eyes open, and walks toward the balcony rail"). | Medium | Matches `ui.md`. | Fixed |
| SA-027 | s10 | Drawer | "Cryptographically append-only" is a claim nothing implements. "UTC" and "Decision #REC_04192" are invented. | High | "Append-only. Nothing here can be edited or deleted.", plain time, "Record 1 of 5". | Fixed |
| SA-028 | s02, s12 | Stage count | "Stage 3 of 7" while s04 and `ui.md` list 8 stages. | Medium | "Stage 3 of 8". | Fixed |
| SA-029 | s12 | Frame 3 | The invented no-speech-gaps error code is not in the error taxonomy. "Re-analyze with lower threshold" has no spec behind it. | High | "Finished, 0 drafts" and "Try another clip". | Fixed |
| SA-030 | s12 | Frame 5 | "Saved on this device and sent when you reconnect" and "2 edits pending sync" claim offline support. UD-028 says offline actions are disabled with no offline claim. | High | "Actions are disabled until the connection returns. The text in the editor is kept." | Fixed |
| SA-031 | s03, s09, s11 | Voice list | "Matthew (Standard)". UD-028 says Neural voices in every sample. | Low | "(Neural)". | Fixed |
| SA-032 | s11 | Dialog | Four tabs (Timing, Appearance, Keyboard) with `aria-selected` on plain buttons. UD-028 limits settings to voice and rate. | Medium | One pane with voice and rate. | Fixed |
| SA-033 | s13 | Built with Kiro | Scheduler and studio listed as Planned, but `core/src/scheduler.ts` and `apps/booth` exist. Stale status. | Medium | Scheduler Done (`core/src/scheduler.ts`), studio screens on fixture data Done, studio with a server Planned. | Fixed |
| SA-034 | s13 | Sources | "Public domain print verified at source." Nobody verified a print. | High | States what Wikipedia says and that the print needs a stated license (`ui.md` section 17). | Fixed |
| SA-035 | s01 | Status copy | "The scheduler and the studio are not built yet." Out of date. | Medium | States what exists and what does not. Done and Planned lists updated. | Fixed |
| SA-036 | s01 | Frame | Caption "Frame from Nosferatu" over an empty box read as a real frame. | Low | "Frame placeholder, Nosferatu (1922), public domain". | Fixed |
| SA-037 | All | Headers | Fixed 48 or 56 px headers with unwrapped nav. Overflowed at 375 px and below. | High | Headers wrap, project tabs drop their divider on small screens. | Fixed |
| SA-038 | s05, s06, s10, s13 | Layout | Fixed `w-[28rem]`, `w-[22rem]`, `w-96`, side by side panes and a 200 px TOC with no small-screen layout. | High | Panes stack below 1024 px. | Fixed |
| SA-039 | s02 | Table | Name column collapsed to 12 px wide at 320 px. | High | Table has a minimum width inside its scroll container. | Fixed |
| SA-040 | s09 | Actions | Blocked-state button row ran past the viewport at 320 px. | Medium | Rows wrap. | Fixed |
| SA-041 | All | Body | `min-h-[1024px]` and `min-h-[884px]` and `data-stitch-vh` attributes (Stitch viewport artifacts). | Low | `min-h-screen`. | Fixed |
| SA-042 | All | Targets | Header links 16 px tall, range input 6 px tall, icon-only buttons under 24 px. | Medium | 24 px minimum on links, buttons and fields, slider is 24 px. | Fixed |
| SA-043 | s05, s15 | Icon-only buttons | Back 5 s, Forward 5 s, Mute, Back, Listen, Edit relied on a decorative icon. | Medium | Visible text labels. The decorative icons are removed. | Fixed |
| SA-044 | All | Icons | Decorative icons (movie, image, terminal, tune, headphones, search, add, cloud_upload, download, theme moon and sun). `DESIGN.md` allows icons only as status support. | Medium | Removed. Kept only: check, check circle, close, warning, pause, play, dashed circle, info, clock, three dots. | Fixed |
| SA-045 | All | Draft icon | Draft used a solid circle. `DESIGN.md` says dashed circle. | Low | Dashed circle. | Fixed |
| SA-046 | `ghost_narrator_design_system.md` | Line 8 | Em dash. Failed `npm run style:check` at the start of this task. | Medium | Removed. | Fixed |
| SA-047 | `ghost_narrator_design_system.md` | Shapes | `full: 9999px` contradicts "6px maximum". | Medium | Removed. | Fixed |
| SA-048 | `ghost_narrator_design_system.md` | Components | Points to a `components/` folder that does not exist. | Low | Section rewritten to point at the screens and `tokens.css`. | Fixed |
| SA-049 | All | `format:check` | The 15 `code.html` files failed Prettier at the start. | Low | Formatted. `assets/stitch.css` is generated and listed in `.prettierignore`. | Fixed |
| SA-050 | s05, s06, s07, s11 | Dialogs | Static mock. No focus trap, no focus return. | Medium | Booth `Dialog` traps Tab, closes on Escape and returns focus to the opener. Tested in `focus-trap.test.ts` and in Chromium. | Fixed |
| SA-051 | All | Command menu | "Command menu, Ctrl K" button does nothing. UD-029 says it has no owner task. | Medium | Booth opens a keyboard-operable command menu on Ctrl K or Cmd K that lists every route (`palette.ts`). | Fixed |
| SA-052 | s05 | Footer | "Property tests: not run yet" in `ui.md`. `evidence/pbt/` holds one counterexample record and no pass count. | Low | The Booth footer no longer shows a count. It points to `core/test/properties.test.ts`. | Fixed |
| SA-053 | s03 | Layout | Shows an empty drop zone, a chosen file and a filled form at once. | Low | Documented. It is a state sheet. The Booth shows one state at a time. | Documented |
| SA-054 | s06 | Layout | Inline editor (state A) and reject dialog (state B) on one canvas. | Low | Documented. The Booth opens the dialog from "Reject with reason" only. | Documented |
| SA-055 | s05, s08 | Timeline | Timeline blocks are not tab stops (UD-026). The cue list is the keyboard path. | Low | Documented. | Documented |
| SA-056 | s05, s08, s15 | Video | No video or frame image. Boxes are labelled placeholders. | Low | Documented. A real print needs a stated license first. | Documented |
| SA-057 | s14 | Usher output | `apps/usher` has no CLI yet. The panels show the intended format. | Low | Documented in the screen header text: "Output specifications". | Documented |

## Screen to Booth route mapping

Status note, added after this audit: this table is the 2026-11-12 mapping. The flat paths in its Booth route column answer 308 to `/app` (`apps/booth/src/flat-routes.ts`). The pages that exist now are `/`, `/about`, `/demo`, `/states`, `/usher`, `/app`, `/app/[projectId]`, `/app/[projectId]/export` and `/app/[projectId]/audit`. Read the Booth route column as history.

Booth routes live in `apps/booth/app`. Every screen has a route when the table was written.

| ID | Stitch screen | Booth route | Notes |
| --- | --- | --- | --- |
| S01 | `s01_landing` | `/` | |
| S02 | `s02_project_library` | `/projects` | Delete dialog is S16.3 in the Booth. |
| S03 | `s03_new_project` | `/projects/new` | Checks the file in the browser. Upload is Planned. |
| S04 | `s04_analysis_in_progress` | `/projects/new/analysis` | Preview of the stages. The pipeline is Planned. |
| S05 | `s05_cue_review_workspace` | `/studio` | Also `/demo` over the fixture bundle. |
| S06 | `s06_cue_edit_and_reject_with_reason` | `/studio` | Edit panel and reject dialog inside the studio. |
| S07 | `s07_approve_all_review_gate` | `/studio` | Dialog opened by Shift+A or the button. Names the cues that stay Draft. |
| S08 | `s08_listen_mode` | `/studio/listen` | |
| S09 | `s09_export` | `/studio/export` | |
| S10 | `s10_audit_log` | `/studio/audit` | |
| S11 | `s11_settings_dialog` | `/settings` | The Stitch version is a dialog, the Booth has a page. |
| S12 | `s12_system_states` | `/states`, `error.tsx`, `not-found.tsx`, `loading.tsx` | Reference sheet plus the real route states and offline banner. |
| S13 | `s13_about_and_kiro_evidence` | `/about` | |
| S14 | `s14_usher_cli_output` | `/usher` | Output specification of `apps/usher`, marked Planned. |
| S15 | `s15_mobile_review` | `/studio` below 1024 px | Same route, with Cues, Player and Inspector tabs. |

## Totals

57 findings. 52 Fixed, 5 Documented, 0 Open.

## Rebuild and re-check

```
cd stitch_ghostnarrator/assets
npx --yes tailwindcss@3.4.17 -c tailwind.config.cjs -i stitch.src.css -o stitch.css --minify
```

Then `npm run style:check`, `npm run format:check` and `npm run tokens:check` from the repository root.
