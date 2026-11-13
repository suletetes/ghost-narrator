---
inclusion: fileMatch
fileMatchPattern: "{apps/booth/**,ghost-narrator-ui/**,**/*.tsx,**/*.css}"
---

# Frontend steering

Applies to `apps/booth`. Hosted on Vercel. Visual and interaction design lives in `ghost-narrator-ui/ui.md`, audit method in `ghost-narrator-ui/UI_AUDIT_PROMPT.md`.

## Stack

- Next.js 16 App Router, React 19, TypeScript strict.
- Styling uses the `--gn-*` CSS variables from the synced token copy (`apps/booth/app/tokens.css`). No hardcoded hex in components.
- Tailwind CSS v4, shadcn/ui and `@base-ui/react` are not installed. Their use is deferred and awaits owner confirmation (ADR 0013, Proposed; Assumption A-25). Do not add them without a new ADR.
- Server Components by default. Add `"use client"` only for interaction (player, timeline, review actions).

## Rules

1. Tokens come from `ghost-narrator-ui/DESIGN.md` and `ghost-narrator-ui/tokens.css`, with behavior in `ghost-narrator-ui/ui.md`. Do not invent new colors or spacing in components. Run `npm run ui:contrast` after any token change.
2. One component per file. Props typed. No `any`.
3. Data access goes through typed functions that call the API. Components never talk to AWS directly.
4. The scheduler and WebVTT logic are imported from `@ghost-narrator/core`. Never reimplemented in the UI.
5. Loading, empty, error and partial states exist for every data view (REQ-STU-026).
6. Copy follows `writing-style.md`: sentence case, short, no em or en dashes, no emoji.
7. Run `accessibility.md` checks before finishing a UI change.
   Visual identity (ADR 0009): editing-suite look, warm near-black and paper-white themes, one amber accent, green for Approved, Placed and fits, red for Rejected, errors and Unplaced (UD-033), blue-grey for information. IBM Plex Sans for the interface, IBM Plex Mono with tabular numerals for timecodes, Newsreader for display headings only. Hairlines instead of shadows, radius 6px at most, 4px spacing grid. No gradients, glow, blur, emoji or decorative icons.
   The cue list is the primary editor and is fully keyboard operable. The keyboard map is in `ui.md` section 16. Single-key shortcuts only work inside their regions and can be turned off.
8. Vercel Hobby is non-commercial only. Note the plan in `docs/` if the project changes status.

## Performance

- Do not load the video into memory. Stream with range requests.
- Virtualize cue lists above a few hundred rows.
- Keep client bundles small. Lazy load the timeline.
