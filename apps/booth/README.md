# @ghost-narrator/booth

The Booth: the studio where a describer reviews, edits and approves every description line.

Status: pre-alpha, deployed at https://ghost-narrator.vercel.app. The studio runs on the server. Projects, uploads, analysis runs, cue decisions, the schedule, export and the audit log are stored through the repository in `lib/repository/`. Browser storage is not used for project data. Voice and speaking rate are saved on the project record through `PATCH /api/projects/[id]`. The flat routes (`/projects`, `/studio`, `/settings`) moved under `/app` (BS-T16, decision D-016) and now answer with a permanent redirect.

## What exists

| Item | Where | Notes |
| --- | --- | --- |
| Shell: skip link, banner, navigation, main, footer, one polite live region | `app/layout.tsx` | `announce()` in `src/announce.ts` writes to the live region |
| Not found and error pages | `app/not-found.tsx`, `app/error.tsx` | |
| Security headers | `proxy.ts`, `src/security-headers.ts`, `next.config.ts` | `proxy.ts` sets a fresh CSP nonce on each response; scripts run only with that nonce (no `unsafe-inline` for scripts). Styles still allow `unsafe-inline`. Pages that read the nonce render per request, not at build time. `next.config.ts` sets the other headers. HSTS applies on HTTPS only |
| API helpers | `lib/http.ts` | Error object `{ error: { code, message, correlationId } }`, status codes of booth design 6, zod body parsing with byte bounds |
| Project API | `app/api/projects/` | Create and read projects, upload URLs, analysis start and cancel, analysis result, speech, schedule, cue transition, shorten, flag, cue audio, export, audit read, and session invite |
| Project list and upload | `app/app/page.tsx` | Upload a clip and open a project |
| Studio at `/app/[projectId]` | `app/app/[projectId]/page.tsx`, `components/studio/`, `components/cues/` | Cue review: approve, reject and restore through the core lifecycle, with shorten and flag. Speech corrections go through the speech route. Placement comes from the core scheduler |
| Speech measurement for cue edits, voice changes and speaking-rate changes | `lib/cue-measure.ts`, `app/api/projects/[id]/` | Calls the worker `measure` event (renders with Polly, stores the audio, returns the length). It runs only when `POLLY_VOICE_IDS` lists a voice and `WORKER_FUNCTION_NAME` is set. When either is missing the request returns `E_POLLY` (502) and changes nothing. The daily generation cap is checked before the call. Verified through a live export with the audio mix on the deployed app |
| Timeline | `components/timeline/` | Four lanes (speech, read-aloud, cues, pauses), a text list of the same items, and a frame keyboard map |
| Player and Listen mode | `components/player/`, `components/listen/` | The player shows the caption for the placed cue at each time. Listen mode builds on the player |
| Export at `/app/[projectId]/export` | `components/export/`, `app/api/projects/[id]/export/route.ts` | WebVTT, the sidecar for extended cues, and the audio mix. Output goes through the core WebVTT serializer and export builder |
| Audit log at `/app/[projectId]/audit` | `components/audit/`, `lib/audit.ts`, `app/api/projects/[id]/audit/route.ts` | Every decision in order, with redacted reads and a JSON download |
| Demo at `/demo` | `app/demo/`, `components/demo/` | Labelled "Fixture data, not a recorded run". Runs on the built-in sample only. Does not write to the server |
| Repository | `lib/repository/` | DynamoDB when `DDB_TABLE` is set. Without it, outside production, an in-memory store is used for local development and tests, and its data is lost when the process restarts. With `NODE_ENV=production` and no `DDB_TABLE`, the first repository call throws |

Tests: vitest covers the logic in `lib/`, `src/`, `components/` and the API routes. The Playwright suite in `e2e/` runs the journeys with keyboard only, plus axe checks. Its `/api` responses are mocked with `page.route`, so that suite does not exercise the server routes. The live deployment was separately driven through Chromium, Firefox and WebKit on desktop and mobile, and its real API routes and error paths were checked; see `evidence/gate/BROWSER-SWEEP.md`. No screen reader pass is recorded. This README makes no accessibility conformance claim.

## Run

```
npm run dev --workspace @ghost-narrator/booth
npm run build --workspace @ghost-narrator/booth
```

The shell was generated with `npx create-next-app@latest booth --ts --app --eslint --no-tailwind --use-npm --no-git --no-src-dir --yes` (Next.js 16, React 19) and then trimmed: the sample page, the fonts fetched from Google at build time, and the experimental flags were removed. Set `XDG_CONFIG_HOME` to a writable directory if the generator fails creating its config folder.

## Mock mode

`npm run dev` starts the Booth with sample projects in every state (in review, analyzing, exported, empty, analysis failed) and a describer session that owns them. Use it to view the project, studio, audit and export pages without AWS. The code is in `lib/mock/`.

- Every project title starts with `Mock:` and a banner on every page says the data is mock.
- Nothing is a pipeline run. Storage signs no real links, so the video does not play.
- It is on by default in `npm run dev`. Set `BOOTH_MOCK=0` to run dev against the in-memory store with no sample data. `npm run mock:dev` still works and does the same as `npm run dev`.
- It turns off when any real setting is present (`DDB_TABLE`, `S3_BUCKET`, `INVITE_CODE`, `WORKER_FUNCTION_NAME`, `VERCEL`, `AWS_LAMBDA_FUNCTION_NAME`). A request that does not come to `localhost` or `127.0.0.1` gets a visitor session, not the mock describer.
- It is never on when `NODE_ENV` is `production`, so `npm run start` and a Vercel deployment show no mock data, even if `BOOTH_MOCK=1` is set (`test/mock.test.ts`).

## Planned

| Item | Status | Owner |
| --- | --- | --- |
| Tailwind v4, shadcn/ui with @base-ui/react on top of the Next.js 16 shell | Deferred: the app uses plain CSS classes over the design tokens, and these packages are not installed | `.kiro/specs/booth-studio` |
| Deployment of the Booth and its DynamoDB table | Done 2026-11-25, owner step T-033 closed | `docs/deploy.md`, `evidence/gate/BROWSER-SWEEP.md` |
| Screen reader and keyboard passes on the studio | Not recorded | `docs/KNOWN-LIMITATIONS.md` |


## Open assumptions

| Item | Source | Status |
| --- | --- | --- |
| AC-EXP-2 placement. The H96 statement and the fallback sit on the export page (`/app/[projectId]/export`). The requirement says "playback page" | `.kiro/specs/booth-studio/requirements.md` line 37 | Open. The line does not name the export page or the player page, so the statement stays where it is. The owner must name the page |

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

## Diagrams

The diagrams are SVG files in `docs/diagrams/svg/`. Each image links to its SVG for full resolution. Open the SVG in a browser and click a box, or focus it and press Enter, to highlight its connections.

### Booth request flow

[![Booth request flow: from upload to export](../../docs/diagrams/svg/07-booth-routes.svg)](../../docs/diagrams/svg/07-booth-routes.svg)

[SVG](../../docs/diagrams/svg/07-booth-routes.svg)

The numbered steps follow the order a describer works in: create a project and get a presigned upload URL, PUT the clip straight to the media bucket (the Booth server never receives the video), start analysis, review cues, set timing, then export.

### Cue review lifecycle

[![Cue review lifecycle (human decisions only)](../../docs/diagrams/svg/04-review-lifecycle.svg)](../../docs/diagrams/svg/04-review-lifecycle.svg)

[SVG](../../docs/diagrams/svg/04-review-lifecycle.svg)

This is the complete transition table from core/src/lifecycle.ts. Only a human can change a status. Any other actor gets an error and no side effect.

- draft: edit (stays draft), approve, reject.
- approved: edit (back to draft), extend (video pauses, only when the pause fits the maximum and the budget), reject.
- extended: approve, edit (back to draft), reject.
- rejected: restore (back to draft). Rejected cues stay in the record for audit.
- flag: writes an audit row and leaves the status unchanged, from any status.

### Export flow

[![Export: WebVTT, sidecar and optional audio mix](../../docs/diagrams/svg/06-export-flow.svg)](../../docs/diagrams/svg/06-export-flow.svg)

[SVG](../../docs/diagrams/svg/06-export-flow.svg)

The export route refuses to run while any approved cue is unplaced, and it shows the reason as text. It then selects the approved and extended cues. The core builds the WebVTT file and the sidecar JSON, which records each pause in integer milliseconds. The optional audio mix is a worker event that places each approved cue at its scheduled window.

### Listen mode

[![Listen mode: the player plays description audio at each cue window](../../docs/diagrams/svg/08-listen-mode.svg)](../../docs/diagrams/svg/08-listen-mode.svg)

[SVG](../../docs/diagrams/svg/08-listen-mode.svg)

Listen mode loads one short-lived audio link per approved and extended cue. The audio route checks the owner, the cue and the measured hash before it signs a link. A cue whose audio is missing is skipped, and the page says so in text. The player announces the current cue as text.

