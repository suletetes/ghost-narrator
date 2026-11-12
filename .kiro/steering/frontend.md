---
inclusion: fileMatch
fileMatchPattern: "{apps/booth/**,ghost-narrator-ui/**,**/*.tsx,**/*.css}"
---

# Frontend steering

Applies to `apps/booth`. Hosted on Vercel. Visual and interaction design lives in `ghost-narrator-ui/ui.md`, audit method in `ghost-narrator-ui/UI_AUDIT_PROMPT.md`.

## Stack

- Next.js 16 App Router, React 19, TypeScript strict.
- Tailwind CSS v4 with CSS-first design tokens (`@theme` in the global stylesheet). No hardcoded hex in components.
- shadcn/ui with `@base-ui/react` primitives.
- Server Components by default. Add `"use client"` only for interaction (player, timeline, review actions).

## Rules

1. Tokens come from `ghost-narrator-ui/DESIGN.md` and `ghost-narrator-ui/tokens.css`, with behavior in `ghost-narrator-ui/ui.md`. Do not invent new colors or spacing in components.
2. One component per file. Props typed. No `any`.
3. Data access goes through typed functions that call the API. Components never talk to AWS directly.
4. The scheduler and WebVTT logic are imported from `@ghost-narrator/core`. Never reimplemented in the UI.
5. Loading, empty, error and partial states exist for every data view.
6. Copy follows `writing-style.md`: sentence case, short, no em or en dashes, no emoji.
7. Run `accessibility.md` checks before finishing a UI change.
8. Vercel Hobby is non-commercial only. Note the plan in `docs/` if the project changes status.

## Performance

- Do not load the video into memory. Stream with range requests.
- Virtualize cue lists above a few hundred rows.
- Keep client bundles small. Lazy load the timeline.
