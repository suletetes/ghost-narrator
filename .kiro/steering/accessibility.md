---
inclusion: always
---

# Accessibility steering

An accessibility product that is itself inaccessible fails its purpose. Apply this to the studio UI (`apps/booth`), the CLI output, and every exported file.

## Standards we work to

- WCAG 2.2 AA for the studio UI, as the reference for checks and not a conformance claim (REQ-A11Y-018).
- WCAG 1.2.5 (audio description, prerecorded, AA) is the workflow the product supports.
- WCAG 1.2.7 (extended audio description, AAA) is supported through labeled pauses.
- We do not claim conformance for any video.

## UI rules

1. Every control works with the keyboard alone. Visible focus ring, at least 3:1 contrast against its background.
2. Text contrast at least 4.5:1 (3:1 for large text and UI boundaries), in both the dark and the light theme. `npm run ui:contrast` checks every token pair. Tertiary text only on surfaces 0 to 2. Requirement: REQ-A11Y-013.
3. Approve, reject and edit actions are real buttons with text labels. Color never carries meaning alone.
4. The timeline has a text equivalent: an ordered list of cues with start, end, status and reason (REQ-A11Y-005).
5. Live changes (draft arrived, cue moved) are announced through a polite live region. Errors use an assertive one (REQ-A11Y-016).
6. Respect `prefers-reduced-motion`: every motion has a non-motion equivalent, and schedule changes are announced in text. No autoplay with sound.
   Single-character shortcuts are active only inside their regions, inactive in text fields, and can be turned off (REQ-A11Y-017).
7. Target size at least 24 by 24 CSS pixels.
8. Dialogs trap focus and return it on close (REQ-A11Y-014).
9. Forms: visible labels, errors tied to inputs with `aria-describedby` (REQ-A11Y-015).
10. Media: the player exposes captions and the generated description track, and shows the current cue as text.

## Output rules

- WebVTT uses `kind="descriptions"` semantics and valid timestamps.
- Because browsers do not natively support `<track kind="descriptions">` (W3C technique H96), the studio ships its own playback of descriptions through per-cue rendered Polly audio, or the mixed audio export. It does not use browser speech synthesis. Document this.
- Cue text is plain text. No markup that screen readers read as noise.

## Process

- Run the `accessibility-reviewer` agent on any UI change.
- Hook `a11y-on-ui-change` prompts that review.
- Automated tools (axe) find part of the problems. Keyboard and screen reader passes are manual and must be logged honestly in `evidence/`.
