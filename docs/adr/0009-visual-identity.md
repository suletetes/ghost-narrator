# ADR 0009: Editing-suite visual identity

- **Status:** Accepted
- **Date:** 2026-11-12
- **Owner:** suletetes
- **Related:** REQ-STU-008, REQ-A11Y-002, REQ-A11Y-003, REQ-A11Y-004, UD-011

## Context

The first design system borrowed the look of a sibling project: neon lime on charcoal, Inter and JetBrains Mono, uppercase micro-labels and themed vocabulary. It read as machine generated. It also fit badly with the work. A describer reads and edits many short lines against timecodes for long stretches, and a blind reviewer checks the result by ear. Both need a calm, dense, predictable screen. Lime on charcoal is also tiring to read for long periods and leaves no room for a second meaning color.

## Decision

Adopt an editing-suite identity, in the spirit of video and audio tools and code review queues (DaVinci Resolve, Pro Tools, Linear, Frame.io as references for density and tone, not for copying).

- Warm near-black neutrals from `#121110` to `#1b1917` (and two more steps), ivory text, and a first-class paper-white light theme.
- One accent, tungsten amber, for the primary action, the focus ring and the playhead.
- Meaning colors with one job each: green for Approved and fits, red for Rejected, error and Unplaced, blue-grey for information.
- Type: IBM Plex Sans for the interface, IBM Plex Mono with tabular numerals for timecodes, Newsreader for display headings only.
- Hairlines and stepped surfaces instead of shadows. Radius of 6px at most. A 4px spacing grid. No gradients, glow, blur, emoji or decorative icons.
- Sentence case. Uppercase micro-labels only for lane names, audit table headers and the keyboard hint strip.
- Tokens live in `tokens.css` at the repository root. Every declared text, boundary, focus and graphic pair is checked in both themes by `npm run ui:contrast` (text 4.5:1, boundaries, focus and graphics 3:1). The computed table is recorded in `docs/audit-2026/04a-ui-tokens.md`, which replaced the removed `ghost-narrator-ui/DESIGN.md`.

## Consequences

- `tokens.css`, the UI design spec parts in `docs/audit-2026/` and the steering files change together. The removed `DESIGN.md`, `ui.md` and `UI_AUDIT_PROMPT.md` are no longer readable sources. The old lime accent and the Inter and JetBrains Mono pairing are retired.
- Adding or changing a color token without a contrast pair fails `npm test`.
- Two themes double the visual states to review. The audit prompt covers both.
- Amber means "act here" and also colors the Extended state. Extended always carries its words and icon and is never a button fill (UD-021).
- Fonts are self-hosted from the three families named above through Fontsource packages (SIL OFL 1.1, see `THIRD_PARTY_NOTICES.md`). The stacks still fall back to system fonts while a font loads.
- The contrast script measures design tokens, not the running page. Computed styles in the built app are still audited, and no conformance claim follows from the table.
