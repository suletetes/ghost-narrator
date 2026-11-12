# @ghost-narrator/booth

The Booth: the studio where a describer reviews, edits and approves every description line.

Status: pre-alpha app shell. One static page renders; the studio itself is Planned.

## Run

```
npm run dev --workspace @ghost-narrator/booth
npm run build --workspace @ghost-narrator/booth
```

The shell was generated with `npx create-next-app@latest booth --ts --app --eslint --no-tailwind --use-npm --no-git --no-src-dir --yes` (Next.js 16, React 19) and then trimmed: the sample page, the fonts fetched from Google at build time, and the experimental flags were removed. Tailwind and shadcn/ui are not installed yet. Set `XDG_CONFIG_HOME` to a writable directory if the generator fails creating its config folder.

## Planned

| Item | Status | Owner |
| --- | --- | --- |
| Tailwind v4, shadcn/ui with @base-ui/react on top of the Next.js 16 shell | Planned | `.kiro/specs/booth-studio` |
| Timeline with speech, read-aloud blocks and cues | Planned | `.kiro/specs/booth-studio` |
| Human approval gate and audit log view | Planned | `.kiro/specs/booth-studio` |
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

Fonts are self-hosted with Fontsource packages (IBM Plex Sans 400, IBM Plex Mono 400, Newsreader 500, Latin subset) and imported in `app/layout.tsx`. Licenses are in `THIRD_PARTY_NOTICES.md`.
