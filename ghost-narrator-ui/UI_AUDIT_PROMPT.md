# Ghost Narrator: UI audit prompt (non-certification)

Use this prompt to review the studio UI. Treat WCAG success criteria as a diagnostic checklist, never as a conformance certification or a product claim. Report only what you inspected. Label every check **Verified**, **Partial**, **Not verified** or **Blocked**.

## Read before auditing

Read these files first:

- `.kiro/specs/ghost-narrator/requirements.md` (REQ ids), `design.md`, `tasks.md`, `traceability.md`
- `.kiro/specs/booth-studio/requirements.md`, `design.md`, `tasks.md`
- `.kiro/steering/accessibility.md`, `frontend.md`, `writing-style.md`, `honesty.md`
- `docs/ACCESSIBILITY.md`
- `ghost-narrator-ui/ui.md`, `ghost-narrator-ui/DESIGN.md`, `ghost-narrator-ui/tokens.css`

Then inspect the code and routes that exist today. Do not assume a planned route, component or endpoint exists. The stitch table in `ui.md` marks unbuilt items as Planned. If `apps/booth` has no code yet, say so and audit the specification instead, labeling each result Not verified for behavior.

## Product boundary

- The studio shows AI drafts, a human review gate, a scheduler and an export. The scheduler, lifecycle and WebVTT logic come from `@ghost-narrator/core`. The UI must not reimplement them.
- The honest claim is the only scheduler guarantee the UI may state: no description is ever scheduled on top of speech, on top of another description, or on top of a title card being read aloud, and every approved line fits its window or becomes a labeled pause.
- The UI supports a WCAG 1.2.5 workflow. It never says a video, page or product is compliant, conformant or passes WCAG.
- Automatic speech detection can miss quiet speech, music or effects. A missing detection is shown as a limit, never turned into a pass.
- Terms are fixed: Draft, Approved, Rejected, Extended, Placed, Unplaced, Gap, Read-aloud block, Review gate.

## Flows to inspect

1. **Landing and about.** The claim, the pre-alpha status, sourced facts only, every unbuilt feature labeled Planned with a task id (AC-LAND-1, AC-LAND-2, AC-ABOUT-1).
2. **Demo.** Opens without sign-in and without an AWS call. Sample content is labeled "Sample". Changing a gap re-runs the scheduler in the browser and the result is announced (AC-DEMO-1, AC-DEMO-2).
3. **Project list and upload.** Limits shown before choosing a file. Rejected files show the error code and a plain message. Demo-clip picker shows license and provenance (AC-LIST-1, AC-LIST-2).
4. **Analysis progress.** Seven stages in an ordered list with `aria-current="step"`. A failed stage shows its error code. No stage is marked Done before the worker reports it (AC-STU-5).
5. **Cue list and review panel.** Each row shows text, status, measured duration, window and, when Unplaced, the reason (AC-STU-2). Approve, reject, edit, extend and restore work by keyboard (AC-STU-3). Disallowed actions are not rendered. The approval state and actor are visible. Cues cannot be reordered.
6. **Live scheduling.** After an edit or approval the schedule updates and a polite live region announces the result without moving focus (AC-STU-4).
7. **Timeline.** Four lanes with text labels and patterns. The text equivalent list exists and matches the graphic. Placed, Extended and Unplaced use icon plus text, never color alone (AC-STU-1).
8. **Speech map banner and gap editor.** The limit of speech detection is stated and corrections are possible (AC-STU-6).
9. **Listen mode.** Eyes-closed playback: the player, current cue text, transcript, keyboard controls. Only Approved and Extended cues are heard. Extended cues pause the video. With a screen reader running, the UI does not speak over the description unless the user turned on text announcements.
10. **Settings.** Voice and rate. The dialog says cues will be re-measured and rescheduled. Focus is trapped and returned.
11. **Export.** Disabled with a text reason while any approved cue is Unplaced, with the Unplaced cues listed (AC-EXP-1). The H96 explanation and a working fallback are present (AC-EXP-2). The export contains no Draft or Rejected cue.
12. **Audit log.** Append-only list with actor, action, from, to and time. No edit or delete controls (AC-AUD-1).
13. **Delete project.** The confirmation names video, frames, cues and audit records. Escape cancels. Focus returns.
14. **Error states.** Trigger or simulate each code in `ui.md` section 9 that can be reached. Messages are plain, carry a correlation id and show no stack trace, raw model output or file path.
15. **Usher CLI output.** Run it against a small fixture if it exists. Check exit codes (0, 1, 2), `--json` shape, the hint text, the clean-run wording, and that it never says compliant or conformant.

## Responsive and interaction checks

Test these widths: 320, 375, 640, 768, 1024, 1280 CSS pixels. Test 200 percent zoom and a 320 pixel reflow. Report any width you did not test.

For every control, check default, hover, keyboard focus, active, disabled, loading and error states where they apply. Confirm:

- No horizontal scroll of main content, overlapping controls, clipped text or off-screen primary action.
- Focus is visible (2px ring, at least 3:1) and follows DOM order. Tab, Shift+Tab, Enter, Space and Escape work. Dialogs trap focus and return it.
- Targets are at least 24 by 24 CSS pixels. Primary actions are about 44 pixels.
- Inputs have visible labels. Icon-only controls have accessible names. No control relies on color or an icon alone.
- Status and error updates are in live regions (polite for progress and schedule, assertive for blocking errors) and do not move focus.
- `prefers-reduced-motion` removes transitions and animation. No autoplay with sound.
- Contrast is measured from computed colors in the running page, not guessed from token names. Tertiary text appears only on surfaces 0 to 2.
- Headings are in order, with one `h1` per page. Landmarks and the skip link exist.
- Forced colors mode keeps focus visible.
- Timeline keyboard behavior: arrow keys between blocks, Enter selects the cue, `[` and `]` nudge the playhead.

## Security and truthfulness checks

- No secret, key or token appears in the page source, network calls, logs or console.
- Upload and download URLs are presigned, short-lived and scoped to one object key (REQ-SEC-006).
- Generation endpoints reject a missing invite code or an exceeded daily cap before any paid call (REQ-SEC-007).
- Security headers come from server configuration (REQ-SEC-008).
- File names, metadata, OCR text and model output are displayed as text and never executed or rendered as markup (REQ-SEC-003).
- Every statistic, price and date in the copy is labeled Verified with a source, or Assumed (REQ-PRD-005).
- Copy states only behavior that exists. Planned items are labeled Planned. Do not call the product compliant, certified or complete.
- The demo video script and the UI describe only shipped behavior (REQ-DEM-005).

## Writing style checks

The writing-style steering applies to UI copy, error messages, CLI output and the documents you write.

- No em dash (U+2014) anywhere in UI copy, alt text, ARIA labels, error messages, titles or metadata.
- No en dash used as a dash. Numeric ranges use "to".
- No emoji.
- Sentence case for headings and buttons.
- No filler phrases from the list in `scripts/check-style.mjs`.
- Run `npm run style:check` and record the result. Also search the rendered page text and the accessible names for the forbidden characters, because the script checks source files, not runtime strings.

## What not to do

- Do not audit routes, components or endpoints that do not exist.
- Do not invent features or treat a mockup as shipped behavior.
- Do not turn missing evidence into a pass. Do not call the app fraudulent for lacking automation.
- Do not claim WCAG conformance from automated checks, or from this audit.
- A zero-issue report is valid only when every claimed check has concrete evidence.

## Output

For each flow and each viewport report:

1. **Verified / Partial / Not verified / Blocked**, with the exact evidence used (command, URL, viewport, tool, screen reader if any).
2. Each defect with the file, component or visible element, the impact, the requirement id and a focused fix.
3. Priority: P0 (security, data loss or a false claim), P1 (workflow or accessibility blocker), P2 (polish).
4. Screenshots for visual defects, saved under `evidence/screenshots/` with the date in the file name.

End with three lists: what was verified, what was not verified and why, and what is Planned and therefore out of scope. Record automated and manual results in `evidence/` with date and scope, as required by REQ-A11Y-008.
