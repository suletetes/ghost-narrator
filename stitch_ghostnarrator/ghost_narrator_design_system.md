---
name: "Ghost Narrator"
description: "A calm, exact, dense editing suite design system for professional audio description."
---

## Overview

Ghost Narrator is a web studio for audio description. It is designed like a professional editing suite (such as DaVinci Resolve's Edit page, Pro Tools, Linear, and Frame.io), not like a marketing site and not like a generic SaaS dashboard.

Audio description is a spoken track that tells blind and low-vision viewers what is happening on screen. In Ghost Narrator, AI drafts audio descriptions from video frames, a human describer reviews and approves every single line, and an intelligent scheduler places each approved line so it never collides with dialogue, other descriptions, or title cards read aloud. The interface is engineered for high operational tempo, keyboard-first navigation, and unambiguous decision-making.

The aesthetic personality reflects an editing suite at night: calm, exact, dense, and quiet. Surfaces are warm near-black tones with ivory text and a single tungsten amber accent evoking a console lamp. A first-class paper-white light theme is provided for daytime work. Authority emerges from restraint, tight hairlines, and precise typography rather than shadows, blurs, or neon flourishes.

## Colors

Ghost Narrator uses a focused palette with clear semantic boundaries. Amber is the only accent color and signifies action: the primary button, focus rings, the playback playhead, selected cue indicators, and extended pauses. Statuses are never conveyed through color alone: each is paired with a distinct icon and explicit wording.

```yaml
colors:
  accent: "#e0a458"
  on-accent: "#1a1307"
  approved: "#7fb58a"
  rejected: "#d9776b"
  info: "#8fa3b8"
  chip-approved: "#1c2a20"
  chip-rejected: "#2e1b18"
  chip-info: "#1b222a"
  chip-extended: "#2e2414"
  border-hairline: "#34302b"
  border-strong: "#7a7266"
  light:
    primary: "#8f5c0c"
    on-primary: "#fffaf0"
    surface: "#fbf8f1"
    on-surface: "#1d1a16"
    panel: "#eee9dd"
    raised: "#e5dfd0"
    dialog: "#ffffff"
    border-hairline: "#d6cfbf"
    border-strong: "#857c6b"
    secondary: "#4f483e"
    tertiary: "#6b6354"
    chip-approved: "#dfeadb"
    chip-rejected: "#f3ddd8"
    chip-info: "#dde5ec"
    chip-extended: "#f3e6cb"
  dark:
    primary: "#e0a458"
    on-primary: "#1a1307"
    surface: "#121110"
    on-surface: "#ede6d6"
    panel: "#1b1917"
    raised: "#24211e"
    dialog: "#2b2825"
    border-hairline: "#34302b"
    border-strong: "#7a7266"
    secondary: "#b5ad9d"
    tertiary: "#948c7d"
    chip-approved: "#1c2a20"
    chip-rejected: "#2e1b18"
    chip-info: "#1b222a"
    chip-extended: "#2e2414"
```

## Typography

The typography system pairs Newsreader for editorial display titles and Listen mode captions with IBM Plex Sans for all interface controls and labels, and IBM Plex Mono (with tabular figures) for timecodes, durations, shortcuts, and diagnostic codes.

```yaml
typography:
  display-lg:
    fontFamily: "Newsreader"
    fontSize: 44px
    fontWeight: 600
    lineHeight: 52px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Newsreader"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 40px
    letterSpacing: -0.25px
  display-md:
    fontFamily: "Newsreader"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 40px
  display-md-mobile:
    fontFamily: "Newsreader"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
  headline-lg:
    fontFamily: "IBM Plex Sans"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
  headline-md:
    fontFamily: "IBM Plex Sans"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
  headline-sm:
    fontFamily: "IBM Plex Sans"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
  body-lg:
    fontFamily: "IBM Plex Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
  body-md:
    fontFamily: "IBM Plex Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
  body-sm:
    fontFamily: "IBM Plex Sans"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
  label-md:
    fontFamily: "IBM Plex Sans"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
  label-sm:
    fontFamily: "IBM Plex Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
  mono-md:
    fontFamily: "IBM Plex Mono"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
  mono-sm:
    fontFamily: "IBM Plex Mono"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
```

## Layout & Spacing

Ghost Narrator uses a dense, rigid 4px grid. Region layouts are separated by 1px hairlines rather than shadows or open whitespace gutters. Studio cue rows are strictly 56px tall. Interactive touch and click targets are at least 24px for compact controls and 44px for primary actions. Reflow is supported down to 320px without horizontal document scrolling.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  base: 16px
  lg: 20px
  xl: 24px
  "2xl": 32px
  "3xl": 40px
  "4xl": 48px
  "5xl": 64px
  cue-row: 56px
  header: 56px
  touch-min: 44px
```

## Elevation & Depth

Ghost Narrator strictly avoids shadows, blur effects, gradients, and glassmorphism. Elevation and layering are achieved exclusively through surface tonal stepping and 1px hairline boundaries (`border-hairline` or `border-strong`). Dialogs and overlays sit on the dedicated dialog surface with flat darkened backdrops.

## Shapes

Shapes are crisp and restrained. Border radii are strictly limited to 2px, 4px, or 6px. There is no fully rounded shape:
- 2px on chips, badges, and status markers
- 4px on buttons, inputs, segmented controls, and terminal panels
- 6px on major panels, dialogs, and floating menus

```yaml
rounded:
  chip: 2px
  sm: 4px
  DEFAULT: 4px
  md: 4px
  panel: 6px
  dialog: 6px
  lg: 6px
```

## Motion & Micro-interaction

Motion is functional and state-driven, never ornamental. Transitions range from 60ms to 280ms using the editing suite curve `cubic-bezier(0.2, 0, 0, 1)`. Timeline cue snapping takes 280ms with `cubic-bezier(0.3, 0.9, 0.3, 1)`. Looping animations, parallax, and scroll-triggered transitions are prohibited. Reduced motion is respected with instantaneous state changes.

```yaml
motion:
  instant:
    duration: 60ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  standard:
    duration: 160ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  cue-snap:
    duration: 280ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0.9, 0.3, 1)
```

## Voice & Content Strategy

Ghost Narrator speaks with the calm, honest authority of professional production software.
- Tone: Calm, exact, restrained, and completely transparent about system capabilities and current pre-alpha status.
- Capitalisation: Sentence case everywhere. Uppercase is allowed at most once per region for micro-labels, never on action buttons.
- No embellishments: Em dashes, en dashes, emoji, AI sparkle icons, and generic hype phrases are banned.
- Realism: Realistic data based on public domain archival film (such as *Nosferatu*, 1922). Timecodes are formatted strictly as `HH:MM:SS:FF` at 24 frames per second.
- Honest states: Loading, empty, error, and offline states exist for every view. Errors always state the cause and actionable next step without stack traces or blame.

## Components

There is no `components/` sticker sheet in this export. The reusable patterns are
the 15 screens themselves (`s01` to `s15`), built from one shared stylesheet in
`assets/`. Colors resolve to the `--gn-*` variables in `ghost-narrator-ui/tokens.css`,
which is the source of truth. The hex values in the YAML above are a copy for
reading and must match that file.

- **Button**: primary (amber fill), secondary (strong border), destructive (red text and border, never filled). See `s03`, `s06`, `s07`.
- **Chip and status**: word first, then a fixed icon shape. See `s05` and `s09`.
- **Table**: hairline row separators, scrollable on narrow screens. See `s02`, `s09`, `s10`.
- **Input field**: visible label above, no placeholder as label. See `s03`, `s11`.
