# Changelog

All notable changes are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow [Semantic Versioning](https://semver.org/) once a release exists.

## [Unreleased]

Pre-alpha and deployed. The specifications, core scheduler, worker, Booth and CDK stacks are live at `https://ghost-narrator.vercel.app`. Real clips have run through the deployed pipeline and the full suite passes under Node 22. Gate G4 passes; G1, G2, G3, G5, G6 and G7 still need human, owner or billing evidence.

### Deployed 2026-11-25

- Six CDK stacks in `us-east-1`, account 8207: Storage, Data, Budgets, Worker, BoothAccess and Deploy.
- Worker image in ECR with static ffmpeg 7.0.2; final digest recorded in `docs/GATE.md`.
- Booth on Vercel with OIDC federation, invite code and the production environment variables. Bedrock uses the account 4226 API key through `AWS_BEARER_TOKEN_BEDROCK` in the Lambda environment only.
- Live end-to-end runs, validation boundaries and a three-browser desktop/mobile sweep recorded in `evidence/gate/BROWSER-SWEEP.md`.

### Fixed

- System correctness pass (`docs/AUDIT-2026-11-15.md`, section "System correctness pass"): analysis runs end and settle, review steps write in one transaction, versioned timeline writes, title-card cues, coded route errors, invite attempt limits and form, stale data recovery, mock mode only in local development, Vercel OIDC role for the Booth, no async worker retries, DynamoDB TTL, prompt rules in the system field with strict schemas and instruction flags on worker text, CSP limited to the media bucket host, CDK synth and worker bundle build in CI. Follow-up: session token rotation on promotion, `__Host-` session cookie, inline style attributes only in the production CSP, bounded worker calls with `maxDuration`, 30-day expiry for run artifacts with a resume guard, and a named scheduler error in the studio.
- Windows portability: LF line endings through `.gitattributes`, Windows-safe test setup, a Node 22 guard (`scripts/require-node-22.mjs`).
- Deployed worker failed at probe with `E_FFMPEG` because the first image used musl-linked Alpine binaries; rebuilt on a static ffmpeg base. Nova Lite wrapped JSON in markdown fences and the strict parser rejected it; the prompt now asks for bare JSON and the parser unwraps one optional fence.
- Export panel labelled the audio mix `.mp3` although the artifact is M4A; corrected to `.m4a`. Home and About still said "Built, not deployed" after deployment; corrected to "Live" with the status test updated.
- Bedrock cross-region inference IAM grant, generated CDK resource names, optional `BOOTH_ORIGINS` CORS, S3 lifecycle rules.
- Sourced facts re-fetched on 2026-11-15 and relabeled Verified. The European Accessibility Act citation is Article 31(2).

- Booth: audit CSV export neutralises cells that start with `=`, `+`, `-` or `@`. A stored review whose cue status disagrees with its decision log is discarded. Booth text is at least 12 px, inline hex colors use tokens, inputs show the 2 px focus ring. `npm run ui:measure` re-runs the responsive and keyboard checks on demand.
- Booth: `/studio/listen` no longer reads `window` during render (React hydration error 418). Touch targets are 44 px on tablet, phone and coarse pointers.

### Added

- Booth studio (`/app/[projectId]`) laid out as the Stitch S05 workspace: cue list with status filters, player frame and timeline with ruler and lane key, cue inspector, summary bar, project tabs, Settings dialog, Listen mode, and pane tabs below 1024 px. Analysis shows as a stage stepper (S04). Export (S09) and audit (S10) pages share the project bar. Differences from Stitch are listed in `ghost-narrator-ui/ui.md` section 19.

- Booth landing page: animated scheduler picture with a pause control, the four steps as tabs, and a "Try the scheduler" widget that runs the core scheduler in the browser. Motion turns off with reduced motion.
- Booth `/about`: on-this-page navigation, a WCAG 1.2.5 and 1.2.7 explainer, a glossary, a questions accordion and a "What we do not claim" section.
- Shared components `LinkButton`, `Tabs`, `Accordion`, `Badge`, `Card` and `Skeleton`, and a favicon, icon and Apple touch icon.
- Mock mode (`npm run mock:dev`) with labeled sample projects, development only.

- `npm run analysis:local` for a local analysis run, and `scripts/report-task-status.mjs`.
- Architecture diagrams as SVG in `docs/diagrams/svg/` with official AWS icons, linked from the READMEs.
- Root README rewritten.

- MIT license, Node 22 pin, npm workspaces and strict TypeScript base config.
- Style gate (`npm run style:check`) and `.kiro` guard (`npm run kiro:check`), each with tests.
- Spec integrity gate (`npm run spec:check`) and a hook and MCP configuration test, each with tests.
- Next.js 16 app shell in `apps/booth` (one static page, no product features).
- Workspace scaffolds: `core`, `apps/usher`, `worker`, `mcp/projectionist`, `infra`.
- Kiro steering, hooks, agents, Crew workflow and MCP settings under `.kiro/`.
- Specifications: umbrella `ghost-narrator` plus `projectionist-core`, `booth-studio`, `usher-cli`, `projectionist-mcp`.
- Gate scorecard in `docs/GATE.md`.
- Project docs: architecture, cost, runbook, accessibility, security model, testing, demo script, submission checklist.
- Architecture decision records 0001 to 0009.
- Audit report (`docs/AUDIT.md`) and known limitations (`docs/KNOWN-LIMITATIONS.md`).
- Booth routes for the remaining Stitch screens: `/projects/new` (S03) and `/projects/new/analysis` (S04), which later redirected to `/app` (BS-T16), and `/states` (S12) and `/usher` (S14), plus `loading.tsx` and an offline banner. A route map test fails when a page is missing or a link points nowhere.
- Booth interactivity: a focus-trapped `Dialog` (Escape, focus return), a Ctrl K command menu over every route, visible toasts with the live region, a reject dialog with a reason kept in the audit log, and Cues, Player and Inspector tabs below 1024 px. The approve-all gate (Shift+A) is not built (UD-015 in `ghost-narrator-ui/ui.md`).
- Booth saved state: settings in localStorage (`gn:` keys only), and a review session that Export, Listen and the audit log read. Download WebVTT, sidecar JSON and audit CSV from fixture data.
- On-demand responsive tooling: `scripts/measure-responsive.mjs` and `scripts/measure-focus.mjs` (need a browser, not part of `npm test`), with results and screenshots in `evidence/ui-responsive/`. 154 runs across every route and studio state at 320 to 1920 px show no horizontal overflow and no target under 44 px up to 1024 px.
- Stitch export audit in `ghost-narrator-ui/STITCH_AUDIT.md`: 57 findings, and the 15 Stitch screens made self-contained (no CDN, no remote fonts), token-driven, linked, and checked for overflow at 320 to 1440 px in Chromium.
- Contrast gate (`npm run ui:contrast`) for the light and dark design tokens, with tests.
- Strategy research under `docs/strategy/` and the official Kiroween rules in `kiroween.md`.
- Issue templates, pull request template and code owners.
- Core library in `core/`: contracts and Result, cue lifecycle with fresh-measurement guard and supersession, invite check and project authorization, gap derivation and greedy scheduler with property tests, WebVTT serializer, parser and validator with `npm run validate:vtt` (f61297d, 9e06d79, 91c0907, 3f267d1, 3b07425).
- Worker review transition handler in `worker/src/transition.ts` (b471b44). Later moved to `apps/booth/lib/transition.ts` (79c00e8).
- Booth app shell with skip link, landmarks, live region, not-found and error pages and security headers (0b1e75f).
- Booth Studio review page at `/studio` over a labelled fixture bundle, with keyboard review and approved-only export (6baa5b5). It is not a recorded run.
- Usher `data-usher-alt` alternative check (1725f94).
- 10 contrast pairs for surfaces 3 and 4 and dialogs; the gate now checks 68 pairs (0cee0e1).
- PC-T14 gate slice, tasks T-039 to T-042 for deadlines and optional prizes, identity, ownership, fresh measurement and supersession rules, one analysis orchestration and one pipeline stage order in the specs (0662ce8, 891bbbe, 4fb79e1, fc09876, c5edbf0, db24f89).
- ADR 0010 to 0013 as Proposed: gate date, category, identity and review lifecycle, Tailwind, shadcn and base-ui (1ea1a62, cb046e7, de4493d).
- Proposed UI decisions UD-022 to UD-033, awaiting owner confirmation (c2998e4).
- Per-finding status lines and a status summary in `docs/audit-2026/02-findings.md`.
- P4 counterexample for the greedy scheduler in `evidence/pbt/2026-11-12-p4-greedy-counterexample.md` (6b0e6ee).

### Fixed

- Forced colors focus rule was overridden by the base focus rule (794a2ca).
- Booth stylesheet used global element selectors; now scoped classes, Plex Sans 600 loaded (0b1e75f).
- Usher no longer treats `aria-describedby` as a documented alternative (1725f94).
- Hook patterns narrowed, Usher usage text fixed, unused `S3_BUCKET` removed from `mcp.json` (59d34aa).
- Stale counts, ids, file names, stage order, cross references and ADR numbering in specs, docs and steering (f418c1d, e37d95a, 789ded4, a1f31e6, c721dfe, 1d7c7c4, 96be411, aa832ba).
- Unused surface list removed from the contrast gate (d039ea2).
- Booth lint errors in `studio.tsx` and Prettier drift in the app routes.
- Booth pages overflowed narrow screens because padding was added to 100% widths. Box sizing is now border-box and grids use `min()` tracks; no page scrolls sideways from 320 to 1440 px in Chromium.
- Booth audit log showed invented entries, Listen mode treated Draft cues as approved and ran a fixed clock, Export ignored the review and used `alert()`. They now read the saved review or say there is nothing yet.
- Booth footer no longer claims a property-test run count.

### Known issues

- Property P4 now passes as a normal test under the exact dynamic program. The old counterexample and seed are kept as a hand-written regression case for the speech-span-removal deviation (ADR 0014, `evidence/pbt/`, D-009).
- The Booth CSP sets a per-request nonce for scripts. Styles still allow `'unsafe-inline'` (`apps/booth/src/security-headers.ts`).
- The Booth has HTTP routes for projects, sessions and the invite code (`apps/booth/app/api/`). The browser journeys mock those calls, so the browser run does not exercise the server.
- Gate items G1, G2, G3, G5, G6 and G7 still lack final human, owner or billing decisions (`docs/GATE.md`): G1, G3 and G5 have live evidence awaiting confirmation; G2, G6 and G7 have no result yet. No screen reader pass, and no Kiro hook or Crew run, is recorded.
