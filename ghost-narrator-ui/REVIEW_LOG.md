# Ghost Narrator: UI review log (template)

**Status:** Template. No review has happened as of 2026-11-12. No Stitch screen exports exist and no route has been inspected with a browser or screen reader. Every row is blank on purpose and means "not reviewed", not "passed". Rows are filled only from real inspection of generated Stitch screens or built routes. The summary counts at the end are blank because nothing was counted.
**Method:** [`UI_AUDIT_PROMPT.md`](UI_AUDIT_PROMPT.md). Task packet: [`T-GATE-11`](../docs/kiro-prompts/T-GATE-11.md). WCAG items are a diagnostic checklist and never a conformance claim.
**Owner:** suletetes

## How to fill this in

1. Copy the whole table block once per screen you review (S01 to S15 in [`STITCH_PROMPT.md`](STITCH_PROMPT.md)) or once per built route. Write the screen or route in the header line of the copy.
2. For each row put a mark (an x) in exactly one of Verified, Partial, Not verified or Blocked. A row with no mark has not been reviewed.
3. Verified and Partial need an Evidence entry: the command, file, URL, viewport width, tool and version actually used. A row with no evidence is Not verified.
4. Blocked needs the blocker in the Evidence cell. Not verified needs the reason (for example the screen was not generated).
5. Each defect gets the screen, element, impact, requirement id, a focused fix and a priority in the last column. P0 is security, data loss or a false claim. P1 is a workflow or accessibility blocker. P2 is polish.
6. Do not audit routes, components or endpoints that do not exist. Do not turn missing evidence into a pass.

## Review header

| Field | Value |
|---|---|
| Screen or route | |
| Source (Stitch export path, URL or commit) | |
| Reviewer | |
| Date | |
| Tool and version | |
| Screen reader and version, if used | |
| Widths tested | |

## Flows to inspect

| Id | Check | Verified | Partial | Not verified | Blocked | Evidence | Defect and priority |
|---|---|---|---|---|---|---|---|
| F-01 | Landing and about: claim, pre-alpha status, sourced facts only, unbuilt features labeled Planned with a task id | | | | | | |
| F-02 | Demo: opens without sign-in and without an AWS call, sample content labeled Sample, gap change re-runs the scheduler and is announced | | | | | | |
| F-03 | Project list and upload: limits shown before choosing a file, rejected files show an error code and plain message, demo-clip picker shows license and provenance | | | | | | |
| F-04 | Analysis progress: eight stages in an ordered list with aria-current step, failed stage shows its error code, no stage marked Done early | | | | | | |
| F-05 | Cue list and review panel: text, status, measured duration, window, Unplaced reason, keyboard approve, reject, edit, extend, restore, no reordering | | | | | | |
| F-06 | Live scheduling: schedule updates after an edit or approval, polite live region announces it, focus does not move | | | | | | |
| F-07 | Timeline: four lanes with text labels and patterns, text equivalent list matches the graphic, icon plus text for Placed, Extended and Unplaced | | | | | | |
| F-08 | Speech map banner and gap editor: the limit of speech detection is stated and corrections are possible | | | | | | |
| F-09 | Listen mode: player, current cue text, transcript, keyboard controls, only Approved and Extended cues heard, Extended cues pause the video | | | | | | |
| F-10 | Settings: voice and rate, re-measure and reschedule notice, focus trapped and returned | | | | | | |
| F-11 | Export: disabled with a text reason while any approved cue is Unplaced, H96 explanation and working fallback, no Draft or Rejected cue exported | | | | | | |
| F-12 | Audit log: append-only list with actor, action, from, to and time, no edit or delete controls | | | | | | |
| F-13 | Delete project: confirmation names video, frames, cues and audit records, Escape cancels, focus returns | | | | | | |
| F-14 | Error states: each reachable code in ui.md section 9, plain message, correlation id, no stack trace, raw model output or file path | | | | | | |
| F-15 | Usher CLI output: exit codes 0, 1 and 2, json shape, hint text, clean-run wording, never says compliant or conformant | | | | | | |

## Responsive and interaction checks

| Id | Check | Verified | Partial | Not verified | Blocked | Evidence | Defect and priority |
|---|---|---|---|---|---|---|---|
| R-01 | Widths 320, 375, 640, 768, 1024 and 1280 CSS pixels tested, untested widths listed | | | | | | |
| R-02 | 200 percent zoom and 320 pixel reflow | | | | | | |
| R-03 | No horizontal scroll, overlapping controls, clipped text or off-screen primary action | | | | | | |
| R-04 | Focus visible (2px amber ring, at least 3:1 in both themes) and follows DOM order | | | | | | |
| R-05 | Tab, Shift+Tab, Enter, Space and Escape work, dialogs trap focus and return it | | | | | | |
| R-06 | Targets at least 24 by 24 CSS pixels, primary actions about 44 pixels | | | | | | |
| R-07 | Inputs have visible labels, icon-only controls have accessible names, no control relies on color or icon alone | | | | | | |
| R-08 | Status and error updates in live regions (polite for progress and schedule, assertive for blocking errors) without moving focus | | | | | | |
| R-09 | prefers-reduced-motion removes transitions and animation, no autoplay with sound | | | | | | |
| R-10 | Contrast measured from computed colors in the running page, tertiary text only on surfaces 0 to 2, npm run ui:contrast recorded | | | | | | |
| R-11 | Headings in order, one h1 per page, landmarks and skip link exist | | | | | | |
| R-12 | Forced colors mode keeps focus visible | | | | | | |
| R-13 | Timeline keyboard behavior: arrows between blocks, Enter selects, Left and Right on the ruler, bracket keys jump between shots | | | | | | |
| R-14 | Single-character shortcuts work only inside their regions, are inactive in text fields and can be turned off | | | | | | |

## Interaction checks

| Id | Check | Verified | Partial | Not verified | Blocked | Evidence | Defect and priority |
|---|---|---|---|---|---|---|---|
| I-01 | Command palette: Ctrl or Cmd+K opens from every route, focus lands in search, Escape closes and focus returns, disallowed commands absent | | | | | | |
| I-02 | Keyboard map: every key in ui.md section 16 does what the table says, inactive in text fields, no shortcut deletes anything | | | | | | |
| I-03 | Cue settles into its gap: 280 ms or less, changed timecode highlighted, polite announcement, reduced-motion variant | | | | | | |
| I-04 | Fit feedback: Fits, Extends by n s or No room, each with icon and words, release restores the scheduled start | | | | | | |
| I-05 | Inline edit: E opens a labeled field, Ctrl or Cmd+Enter saves, Escape cancels, editing an approved cue says it returns to Draft, Undo toast works | | | | | | |
| I-06 | Approve all in view: Shift+A opens the review gate dialog, one decision per cue, cues that cannot be approved are reported | | | | | | |
| I-07 | Optimistic rules: Saving shown first, never Approved first, failed save keeps typed text | | | | | | |
| I-08 | Proof counter: shows a run count only when a record exists in evidence/pbt/, otherwise Property tests: not run yet | | | | | | |
| I-09 | Skeletons: none under 200 ms, longer ones match the final layout and set aria-busy | | | | | | |
| I-10 | Empty states and onboarding: each names the next action, a new visitor can review the demo clip without uploading | | | | | | |
| I-11 | Theme: dark, light and system work, choice persists, visible focus and readable text in every state | | | | | | |

## AI-look audit

| Id | Check | Verified | Partial | Not verified | Blocked | Evidence | Defect and priority |
|---|---|---|---|---|---|---|---|
| A-01 | Generic hero | | | | | | |
| A-02 | Gradient, glow, glass | | | | | | |
| A-03 | Equal card grids | | | | | | |
| A-04 | Icon-in-circle cards | | | | | | |
| A-05 | Uppercase label overuse | | | | | | |
| A-06 | Filler metrics | | | | | | |
| A-07 | Pseudo-technical flourishes | | | | | | |
| A-08 | Stock phrases | | | | | | |
| A-09 | Inconsistent radii | | | | | | |
| A-10 | Low-density dashboard | | | | | | |
| A-11 | Fake screenshots | | | | | | |
| A-12 | Lorem and placeholders | | | | | | |
| A-13 | Color drift | | | | | | |
| A-14 | Type drift | | | | | | |
| A-15 | Comparison with video editor, audio workstation, code review queue, spreadsheet and terminal: density and tone | | | | | | |

## Security and truthfulness checks

| Id | Check | Verified | Partial | Not verified | Blocked | Evidence | Defect and priority |
|---|---|---|---|---|---|---|---|
| SEC-01 | No secret, key or token in page source, network calls, logs or console | | | | | | |
| SEC-02 | Upload and download URLs presigned, short-lived and scoped to one object key (REQ-SEC-006) | | | | | | |
| SEC-03 | Generation endpoints reject a missing invite code or exceeded daily cap before any paid call (REQ-SEC-007) | | | | | | |
| SEC-04 | Security headers come from server configuration (REQ-SEC-008) | | | | | | |
| SEC-05 | File names, metadata, OCR text and model output displayed as text, never executed or rendered as markup (REQ-SEC-003) | | | | | | |
| SEC-06 | Every statistic, price and date in the copy is Verified with a source or Assumption (REQ-PRD-005) | | | | | | |
| SEC-07 | Copy states only behavior that exists, Planned items labeled, no compliant, certified or complete claim | | | | | | |
| SEC-08 | Demo video script and UI describe only shipped behavior (REQ-DEM-005) | | | | | | |

## Writing style checks

| Id | Check | Verified | Partial | Not verified | Blocked | Evidence | Defect and priority |
|---|---|---|---|---|---|---|---|
| W-01 | No em dash (U+2014) in UI copy, alt text, ARIA labels, error messages, titles or metadata | | | | | | |
| W-02 | No en dash used as a dash, numeric ranges use to | | | | | | |
| W-03 | No emoji and no decorative symbols as bullets | | | | | | |
| W-04 | Sentence case for headings, buttons and labels | | | | | | |
| W-05 | No filler phrases from scripts/check-style.mjs, npm run style:check recorded | | | | | | |
| W-06 | Rendered page text and accessible names searched for forbidden characters | | | | | | |
| W-07 | Short sentences that say what happened and what to do next, no exclamation marks in errors | | | | | | |
| W-08 | Every number in the copy is real or labeled Sample, Assumption or Verified with a source | | | | | | |
| W-09 | Terms match the fixed list at the top of ui.md, Pending, Accepted and Flagged not used | | | | | | |

## Responsive, hydration, keyboard and zoom measurement

Measured with Chromium (headless, Playwright) against the real Booth, by `scripts/measure-responsive.mjs` and `scripts/measure-focus.mjs`. Full matrix: `evidence/ui-responsive/results.md`, raw data in `results.json` and `focus-and-zoom.json`, screenshots in `evidence/ui-responsive/screenshots/` (a small set at 320, 768 and 1440 px for home, demo, projects, studio and the studio Inspector tab).

| Check | Result |
|---|---|
| Coverage | 14 routes (13 pages plus not-found) at 320, 375, 768, 1024, 1280, 1440 and 1920 px, plus 8 studio states (reject dialog, approve-all dialog, command menu, keyboard map, Cues, Player and Inspector panes, mid-edit) at the same widths: 154 runs |
| Horizontal scroll | document.scrollWidth equals innerWidth in all 154 runs (production build); no element overflows the viewport outside its own scroller; no clipped text |
| Touch targets | Smallest interactive target is 44 px at every width up to 1024 px and at least 24 px above it, in all 154 runs. Before the fix, 91 runs had targets below the bar (for example Menu 28 px, studio tabs 28 px, nav links 24 px, listen range 18 px) |
| Hydration error 418 | One real source found: `/studio/listen` read `window` during render to set `canSpeak`. Dev (non minified) run before the fix: 7 hydration errors, all on `/studio/listen`. After the fix: 0 hydration errors in 154 dev runs and 154 production runs |
| Keyboard | Tab through 14 routes at 1280 px: 229 focus stops, every stop has a visible outline or box shadow and sits in the viewport. The Next.js dev overlay element is ignored in dev runs |
| Reflow and zoom | 320 x 256 at device scale 4 (400 percent of 1280) and 320 x 400 at scale 2 (200 percent of 640): no horizontal scroll on any of the 14 routes |

Re-run after the review fixes (Booth text raised to the 12 px token, Booth hex colors replaced by tokens, input focus now uses the global 2 px ring): 154 runs, 0 failing, 0 hydration errors; 14 routes, 229 focus stops, 0 focus failures, 0 reflow failures. Re-run with `npm run ui:measure` against a server on port 3100 (on demand, not part of CI because it needs a browser and a running server); evidence is only valid for the commit that produced it.

The SA-005 and SA-012 fixes cover the Stitch HTML. The Booth is covered by the tokens in `apps/booth/app/tokens.css` and the 12 px floor from the review fixes.

Not measured: real touch devices, Safari and Firefox, screen reader output, and browser zoom controls (zoom is emulated with viewport size and device scale factor). The overflow check ignores elements inside their own scroll containers, by design.

## Summary (fill in last)

| Label | Count |
|---|---|
| Verified | |
| Partial | |
| Not verified | |
| Blocked | |
| P0 defects | |
| P1 defects | |
| P2 defects | |
