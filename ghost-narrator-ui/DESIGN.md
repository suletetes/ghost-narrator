# Ghost Narrator design tokens

**Status:** Pre-alpha. Design only. The studio (`apps/booth`) is Planned (task BS-T01).
**Machine-readable source:** `ghost-narrator-ui/tokens.css`. This file explains the choices.
**Context:** `ghost-narrator-ui/ui.md` holds layout, components and flows.

The visual language is a dark, quiet editing room. A describer works for long stretches with their eyes on small text and timing, so the screen stays calm, the text stays readable, and one color marks the next action.

## 1. Principles

1. **Text first.** Every state is a word. Color and icons support the word, they never replace it (REQ-A11Y-003).
2. **One accent.** Lime marks the primary action and the keyboard focus ring. Nothing else is lime.
3. **Borders, not shadows.** Depth comes from stepped surfaces and 1px borders. There are no drop shadows or glows.
4. **Small radius.** 8px is the maximum. Controls use 4px.
5. **Quiet motion.** Motion is short and optional. `prefers-reduced-motion` removes it (REQ-A11Y-004).
6. **Plain wording.** Labels say what the thing does. No theme words without a plain subtitle. No emoji. No dashes as punctuation (see `.kiro/steering/writing-style.md`).

## 2. Color

### Surfaces

| Token | Value | Use |
|---|---|---|
| `--gn-surface-0` | `#0c0c0e` | Page background, behind the video |
| `--gn-surface-1` | `#121214` | Main panels |
| `--gn-surface-2` | `#18181c` | Cards, cue rows, timeline lanes |
| `--gn-surface-3` | `#202026` | Hover, selected row, inputs |
| `--gn-surface-4` | `#2a2a32` | Popovers, tooltips |
| `--gn-border` | `#2e2e38` | Default 1px border |
| `--gn-border-strong` | `#70708a` | Input and control boundaries (3:1 or more) |

### Text

| Token | Value | Use | Allowed on |
|---|---|---|---|
| `--gn-text-primary` | `#ece6d8` | Body, cue text, headings | All surfaces |
| `--gn-text-secondary` | `#b3ad9f` | Help text, metadata | All surfaces |
| `--gn-text-tertiary` | `#8a8478` | Timestamps in dense lists, placeholders | Surfaces 0 to 2 only |
| `--gn-text-disabled` | `#6b665c` | Disabled controls | Exempt from contrast, always paired with a reason in text |

### Accent

| Token | Value | Use |
|---|---|---|
| `--gn-accent` | `#b4f03c` | Primary button fill, focus ring, current-step marker |
| `--gn-accent-hover` | `#c4f65e` | Primary hover |
| `--gn-accent-active` | `#9ed82c` | Primary pressed |
| `--gn-on-accent` | `#10140a` | Text on the accent fill |

There is one primary button per view. In the studio it is "Approve cue" when a draft is selected, and "Export WebVTT" on the export page.

### Cue status

Each status has a fixed word and a fixed icon shape. The word is mandatory.

| Status | Token | Word | Icon shape | Meaning |
|---|---|---|---|---|
| Draft | `--gn-status-draft` | Draft | Dashed circle | Machine text, not approved, never scheduled |
| Approved | `--gn-status-approved` | Approved | Check in circle | A human approved it, scheduled as a standard cue |
| Rejected | `--gn-status-rejected` | Rejected | Cross in circle | A human rejected it, kept for audit |
| Extended | `--gn-status-extended` | Extended | Pause bars | A human approved it as a pause in playback |

### Schedule result

| Result | Token | Word | Icon shape |
|---|---|---|---|
| Placed | `--gn-placed` | Placed | Anchor |
| Unplaced | `--gn-unplaced` | Unplaced | Warning triangle |
| Gap | `--gn-gap` | Gap | Open bracket pair |

An unplaced cue always shows a reason from the scheduler: `no-gap`, `outside-tolerance`, `order-conflict` or `pause-budget`, each with a plain sentence (REQ-REV-006, REQ-SCH-013).

### Timeline lanes

| Lane | Token | Label | Pattern |
|---|---|---|---|
| Speech | `--gn-lane-speech` | Speech | Diagonal hatch |
| Read-aloud | `--gn-lane-readaloud` | Read-aloud block | Dots |
| Cue | `--gn-lane-cue` | Cue | Solid |
| Pause | `--gn-lane-pause` | Pause | Vertical bars |

Lane fills use a pattern in addition to color. Lane colors are graphics, so they need 3:1 against the lane background, not 4.5:1.

### Feedback

`--gn-error`, `--gn-warning`, `--gn-info` and `--gn-success`, each with a `-bg` tint at 10 percent. Feedback text is always inside an element that also carries an icon and a heading word such as "Error" or "Warning".

## 3. Contrast record

Ratios were computed from the hex values with the WCAG relative luminance formula. They are design-time numbers. Computed styles in the built app are checked again during the audit in `UI_AUDIT_PROMPT.md`.

| Pair | Surface 0 | Surface 1 | Surface 2 | Surface 3 |
|---|---|---|---|---|
| Text primary | 15.7 | 15.0 | 14.2 | 13.0 |
| Text secondary | 8.7 | 8.4 | 7.9 | 7.3 |
| Text tertiary | 5.3 | 5.0 | 4.8 | 4.4 (below 4.5, not allowed) |
| Accent as text or ring | 14.4 | 13.8 | 13.0 | 11.9 |
| Border strong | 4.1 | 3.9 | 3.7 | 3.4 |

On-accent text on the accent fill measures 13.7. Status and feedback colors measure 5.3 or more on surfaces 0 to 3 with the exception noted for tertiary text.

## 4. Typography

| Role | Family | Size | Weight | Line height |
|---|---|---|---|---|
| Display | Inter | 2.5rem | 700 | 1.3 |
| Heading 1 | Inter | 1.875rem | 600 | 1.3 |
| Heading 2 | Inter | 1.5rem | 600 | 1.3 |
| Heading 3 | Inter | 1.25rem | 600 | 1.3 |
| Body | Inter | 1rem | 400 | 1.5 |
| Body small | Inter | 0.875rem | 400 | 1.5 |
| Cue text | Inter | 1.125rem | 400 | 1.7 |
| Timecode, ids, error codes | JetBrains Mono | 0.875rem | 400 | 1.6 |
| Caption | Inter | 0.75rem | 500 | 1.5 |

Rules:

- Body text is never below 14px. Captions are 12px and used only for non-essential labels.
- Cue text uses the larger size and relaxed leading, because the describer reads and edits it all day.
- Timecodes and error codes use the monospace face with tabular numbers.
- Headings use sentence case.
- Fonts load with `font-display: swap` and fall back to the system stack in `tokens.css`.

## 5. Spacing

A 4px base. Tokens run from `--gn-space-1` (4px) to `--gn-space-16` (64px). Panels use `--gn-space-4` padding on narrow screens and `--gn-space-6` from 768px up. Interactive targets are at least `--gn-target-min` (24px) in both dimensions, and primary actions use `--gn-target-comfortable` (44px) (REQ-A11Y-002).

## 6. Radius and elevation

| Token | Value | Use |
|---|---|---|
| `--gn-radius-sm` | 2px | Badges, timeline blocks |
| `--gn-radius-md` | 4px | Buttons, inputs, cue rows |
| `--gn-radius-lg` | 8px | Cards, dialogs. This is the maximum |

Elevation steps are surface 0 to surface 4. A dialog sits on surface 4 with a `--gn-border-strong` border and a scrim over the page. No `box-shadow` is used for depth.

## 7. Focus

- Every focusable element shows a 2px lime outline with a 2px offset (`:focus-visible` in `tokens.css`).
- The ring measures at least 3:1 against every surface.
- Focus is never removed with `outline: none` unless a replacement ring is drawn.
- In forced colors mode the ring becomes the system `Highlight` color.

## 8. Motion

| Token | Value | Use |
|---|---|---|
| `--gn-duration-fast` | 100ms | Hover, press |
| `--gn-duration-base` | 160ms | Panel open, row highlight |
| `--gn-duration-slow` | 240ms | Dialog open |

Motion never carries meaning. When a schedule changes, the new state is announced in text through a polite live region, and the playhead and blocks update without animation if reduced motion is on. Video and described audio never autoplay with sound.

## 9. Tailwind v4 mapping

`tokens.css` ends with an `@theme inline` block that maps the variables to Tailwind names: `bg-surface-2`, `text-fg`, `text-fg-muted`, `border-border`, `bg-accent`, `text-on-accent`, `text-status-draft`, `bg-unplaced-bg` and so on. Components use these names. A hex value in a component is a defect.

Import order in `apps/booth/app/globals.css`:

```css
@import "tailwindcss";
@import "../../../ghost-narrator-ui/tokens.css";
```

## 10. Changing a token

1. Change `tokens.css`.
2. Recompute the contrast table in section 3 and update it.
3. Add a decision to the log in `ui.md` (section 12) with the reason.
4. Run `npm run style:check`.
