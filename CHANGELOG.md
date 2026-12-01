# Changelog

All notable changes are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow [Semantic Versioning](https://semver.org/) once a release exists.

## [Unreleased]

Ghost Narrator is live. The Booth is deployed at https://ghost-narrator.vercel.app. Six CDK stacks, the worker container image and the DynamoDB/S3 resources run in AWS. Real clips went through all eight pipeline stages end to end, including WebVTT output, the pause sidecar and the audio mix. The full test suite passes under Node 22. All 10 property tests pass at 10,000 runs with a fixed seed.

### Deployed 2026-11-25

- Six CDK stacks in `us-east-1`: Storage, Data, Budgets, Worker, BoothAccess and Deploy.
- Worker image in ECR with static ffmpeg 7.0.2.
- Booth on Vercel with OIDC federation, invite code and production environment variables.
- End-to-end runs verified in Chromium, Firefox and WebKit at desktop and mobile sizes.
- Two CC0 clips through the full pipeline with decoded, non-silent audio mix output.

### Added

- Booth studio (`/app/[projectId]`): cue list with status filters, player frame and timeline with ruler and lane key, cue inspector, summary bar, project tabs, Settings dialog, Listen mode, and pane tabs below 1024 px.
- Analysis stage stepper (S04). Export and audit pages sharing the project bar.
- Booth landing page: animated scheduler picture with a pause control, four steps as tabs, and a scheduler widget running the core in the browser with no login. Motion turns off with reduced motion.
- Booth `/about`: on-this-page navigation, a WCAG 1.2.5 and 1.2.7 explainer, a glossary, a questions accordion and a "What we do not claim" section.
- Shared components `LinkButton`, `Tabs`, `Accordion`, `Badge`, `Card` and `Skeleton`, plus a favicon, icon and Apple touch icon.
- `npm run analysis:local` for a local analysis run, and `scripts/report-task-status.mjs`.
- Architecture diagrams as SVG in `docs/diagrams/svg/` with official AWS icons.
- Root README rewritten with the precise scheduling guarantee.
- MIT license, Node 22 pin, npm workspaces and strict TypeScript base config.
- Style gate (`npm run style:check`) and `.kiro` guard (`npm run kiro:check`), each with tests.
- Spec integrity gate (`npm run spec:check`) and a hook and MCP configuration test, each with tests.
- Booth app shell with skip link, landmarks, live region, not-found and error pages and security headers.
- Booth Studio review page at `/studio` over a labeled fixture bundle, with keyboard review and approved-only export.
- Booth interactivity: a focus-trapped `Dialog` (Escape, focus return), a Ctrl+K command menu over every route, visible toasts with the live region, a reject dialog with a reason kept in the audit log.
- Booth saved state: settings in localStorage (`gn:` keys only), and a review session that Export, Listen and the audit log read.
- On-demand responsive tooling: `scripts/measure-responsive.mjs` and `scripts/measure-focus.mjs`. 154 runs across every route and studio state at 320 to 1920 px show no horizontal overflow and no target under 44 px up to 1024 px.
- Contrast gate (`npm run ui:contrast`) for the light and dark design tokens, checking 68 pairs with zero failures.
- Core library in `core/`: contracts and Result, cue lifecycle with fresh-measurement guard and supersession, invite check and project authorization, gap derivation and exact dynamic program scheduler with property tests, WebVTT serializer, parser and validator.
- Worker review transition handler in `worker/src/transition.ts`, later moved to `apps/booth/lib/transition.ts`.
- Usher `data-usher-alt` alternative check.
- 10 contrast pairs for surfaces 3 and 4 and dialogs; the gate now checks 68 pairs.
- ADR 0010 to 0016 covering gate date, category, identity, review lifecycle, Tailwind, shadcn, base-ui and the Frankenstein category decision.
- P4 counterexample for the greedy scheduler in `evidence/pbt/2026-11-12-p4-greedy-counterexample.md`.
- Specifications: umbrella `ghost-narrator` plus `projectionist-core`, `booth-studio`, `usher-cli`, `projectionist-mcp`. 233 EARS requirements, 12 steering files, 11 hooks, 6 custom agents.
- Projectionist MCP server with four tools: `detect_shots`, `detect_speech`, `extract_frames`, `read_title_cards`.
- Usher Kiro Power (`apps/usher/power/`) that finds `<video>` elements without a description track.

### Fixed

- System correctness: analysis runs end and settle, review steps write in one atomic transaction, versioned timeline writes, title-card cues, session token rotation on promotion, `__Host-` session cookie, bounded worker calls with `maxDuration`, 30-day expiry for run artifacts with a resume guard.
- Prompt injection defence: system instruction moved to the Bedrock `system` field, Zod `.strict()` on every model output schema, instruction phrase detection before review, bidi stripping in WebVTT output.
- Windows portability: LF line endings through `.gitattributes`, Windows-safe test setup, Node 22 guard.
- Worker image rebuilt on a static ffmpeg base after Alpine musl binary failure at probe.
- Nova Lite wrapped JSON in markdown fences and the strict parser rejected it. The prompt now asks for bare JSON and the parser unwraps one optional fence.
- Export panel labeled the audio mix `.mp3` although the artifact is M4A. Corrected to `.m4a`.
- Bedrock cross-region inference IAM grant, generated CDK resource names, optional `BOOTH_ORIGINS` CORS, S3 lifecycle rules.
- Sourced facts re-fetched on 2026-11-15 and labeled Verified. The European Accessibility Act citation is Article 31(2).
- Booth audit CSV export neutralizes cells starting with `=`, `+`, `-` or `@`.
- Touch targets at 44 px on tablet, phone and coarse pointers.
- Booth pages overflowed narrow screens. Box sizing is now border-box and grids use `min()` tracks.
- Booth audit log showed invented entries. Listen mode now reads the saved review or reports nothing yet.
- Booth footer no longer claims a property-test run count.
- Forced colors focus rule overridden by the base focus rule. Corrected.
- Booth stylesheet used global element selectors. Now scoped classes, Plex Sans 600 loaded.
- Stale counts, ids, file names, stage order, cross-references and ADR numbering in specs, docs and steering.
- Unused surface list removed from the contrast gate.
