# Changelog

All notable changes are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow [Semantic Versioning](https://semver.org/) once a release exists.

## [Unreleased]

Pre-alpha. Documentation, specifications and scaffolding only.

### Added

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
- Contrast gate (`npm run ui:contrast`) for the light and dark design tokens, with tests.
- Strategy research under `docs/strategy/` and the official Kiroween rules in `kiroween.md`.
- Issue templates, pull request template and code owners.
