# @ghost-narrator/booth

The Booth: the studio where a describer reviews, edits and approves every description line.

Status: pre-alpha. The shell and a review screen over a built-in sample bundle exist. The rest of the studio is Planned. Prototype only: settings and audit decisions are kept in browser storage, which is not the server source of truth. BS-T17 moves them to the server. The flat routes (`/projects`, `/studio`, `/settings`) are a prototype until BS-T16 (decision D-016).

## What exists

| Item | Where | Notes |
| --- | --- | --- |
| Shell: skip link, banner, navigation, main, footer, one polite live region | `app/layout.tsx` | `announce()` in `src/announce.ts` writes to the live region |
| Not found and error pages | `app/not-found.tsx`, `app/error.tsx` | |
| Security headers | `proxy.ts`, `src/security-headers.ts`, `next.config.ts` | `proxy.ts` sets a fresh CSP nonce on each response; scripts run only with that nonce (no `unsafe-inline` for scripts). Styles still allow `unsafe-inline`. Pages that read the nonce render per request, not at build time. `next.config.ts` sets the other headers. HSTS applies on HTTPS only |
| API helpers | `lib/http.ts` | Error object `{ error: { code, message, correlationId } }`, status codes of booth design 6, zod body parsing with byte bounds |
| Studio review at `/studio` | `app/studio/`, `src/review.ts` | Labelled "Fixture data, not a recorded run". Approve, reject and restore use the core lifecycle. Placement comes from the core scheduler. Export writes approved, placed cues through the core WebVTT serializer |
| Review keys | `src/review.ts` `keyToAction` | A approves a Draft or restores a Rejected cue, R rejects, Up and Down move. They work only inside the review region, not in text fields, not with a modifier, not on key repeat, and not when the switch is off. Every action is also a button |

Limits of this slice: decisions live in the page and are not saved; there is no server call, no player, no Listen mode, no Extend, no edit and no gap editing. Tests cover the logic in `src/` with vitest. No browser, keyboard-only or screen reader testing has been done on these pages, and this README makes no accessibility conformance claim.

## Run

```
npm run dev --workspace @ghost-narrator/booth
npm run build --workspace @ghost-narrator/booth
```

The shell was generated with `npx create-next-app@latest booth --ts --app --eslint --no-tailwind --use-npm --no-git --no-src-dir --yes` (Next.js 16, React 19) and then trimmed: the sample page, the fonts fetched from Google at build time, and the experimental flags were removed. Tailwind and shadcn/ui are not installed yet. Set `XDG_CONFIG_HOME` to a writable directory if the generator fails creating its config folder.

## Planned

| Item | Status | Owner |
| --- | --- | --- |
| Tailwind v4, shadcn/ui with @base-ui/react on top of the Next.js 16 shell | Deferred: the slice uses plain CSS classes over the design tokens, and the packages are not installed | `.kiro/specs/booth-studio` |
| Timeline with speech, read-aloud blocks and cues | Planned | `.kiro/specs/booth-studio` |
| Human approval gate (review screen exists over a sample bundle), audit log view | Partly built; audit view Planned | `.kiro/specs/booth-studio` |
| Deployment on Vercel | Decision pending | `.kiro/specs/booth-studio` |

## Design tokens and fonts

The visual system is defined in `ghost-narrator-ui/`. The source of truth is `ghost-narrator-ui/tokens.css`. Vercel builds this app with `apps/booth` as the root directory, so it cannot import that file directly. A script keeps a copy in the app instead.

| Step | Command | Effect |
| --- | --- | --- |
| Change a token | edit `ghost-narrator-ui/tokens.css`, then `npm run ui:contrast` | Checks every declared color pair in both themes |
| Update the copy | `npm run tokens:sync` | Writes `app/tokens.css` (the source without its Tailwind `@theme` mapping) |
| Detect drift | `npm run tokens:check` | Fails if the copy differs from the source |

Do not edit `app/tokens.css` by hand. `app/globals.css` imports it and uses `--gn-*` variables for background, text, border, focus ring and motion. Dark is the default; light follows `data-theme` or `prefers-color-scheme`; reduced motion zeroes the motion tokens. All of that is plain CSS in the token file.

When Tailwind v4 is installed, set `STRIP_TAILWIND` to `false` in `scripts/sync-tokens.mjs`, import `tailwindcss` before the tokens in `globals.css`, and run `npm run tokens:sync`.

Fonts are self-hosted with Fontsource packages (IBM Plex Sans 400 and 600, IBM Plex Mono 400, Newsreader 500, Latin subset) and imported in `app/layout.tsx`. Licenses are in `THIRD_PARTY_NOTICES.md`.
