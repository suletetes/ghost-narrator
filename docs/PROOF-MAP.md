# Proof map

Maps each question in `KIRO_USAGE.md` to its artifact, status, proof that exists and proof that is missing. Last updated 2026-11-12, checked against commit a4b5e54. Rows 3, 6, 7 and 8 were brought in line with the status in `KIRO_USAGE.md` (last updated 2026-11-13, proof checked against commit f31959e).

"Script run" means a command run in a shell, recorded in `evidence/runs/`. It is not a Kiro hook run, Crew run or property test run. Test counts in the logs (227, 246, and 290 at HEAD) are point in time: each is correct for the commit named in its log. How to produce Kiro records: `evidence/HOW-TO-RECORD.md`.

| # | Question | Artifact path | Status | Proof that exists | Proof that is missing | Produced by |
|---|---|---|---|---|---|---|
| 1 | Which Kiro apps were used, and how did they differ? | `.kiro/crew.md`, `evidence/kiro-ide/`, `evidence/kiro-cli/`, `evidence/kiro-web/`, `evidence/crew/` | Planned (the Crew definition file is Done) | Crew definition committed in 2f97f9a | Session exports from IDE, CLI and Web. A Crew run output. The comparison text | Maintainer, task T-037 and T-035 |
| 2 | Which agents were created, and what did they change? | `.kiro/agents/*.md`, `.kiro/agents/ghost-*.json` | Done for the definitions, Planned for run outputs | Prompt files committed (0da484f, d76ea52, f1aea2e, f3e40a3). Agent JSON files committed in a5fa46b. Agent cards checked by `scripts/check-agents.test.ts`, an example-based test, in `evidence/runs/2026-11-12-test.md` | Run outputs under `evidence/<agent>/` | Maintainer in Kiro, task T-037 |
| 3 | Which workflows were automated, and how did that help? | `.kiro/hooks/*.kiro.hook`, `evidence/hooks/` | Done for ten committed hook files, In progress for integrate-new-agent, Planned for run logs | Ten hook files committed. The eleventh is added but not committed. Parse test `scripts/check-hooks.test.ts` (example-based): `evidence/runs/2026-11-12-hooks-parse-test.md`. Script runs of the commands the hooks call: style, kiro, spec, links, typecheck. `npm run validate:vtt` and `npm run usher:lint` exist | Any log of a hook firing inside Kiro (`evidence/hooks/`) | Maintainer in Kiro, task T-037 |
| 4 | How was the spec structured, and how did it compare with vibe coding? | `.kiro/specs/` | Done for the specs, In progress for traceability, Planned for the comparison | Spec files committed. Script runs: `evidence/runs/2026-11-12-spec-check.md`, `evidence/runs/2026-11-12-links-check.md`. Contract checks are example-based tests | Exported Kiro conversation that generated the specs. Comparison text after a real build | Maintainer, task T-035 |
| 5 | Which steering strategy made the biggest difference? | `.kiro/steering/*.md`, `scripts/check-style.mjs` | Done for the files, Planned for the answer | Steering files committed. `evidence/runs/2026-11-12-style-check.md` (script run). Style-check test is example-based | Any record of steering changing Kiro output. The comparison text | Maintainer, task T-035 |
| 6 | How did extending Kiro with MCP help? | `.kiro/settings/mcp.json`, `mcp/projectionist/`, `evidence/mcp/` | Context7 and Projectionist entries Done, server and four tools Done. Session use Planned | `.kiro/settings/mcp.json` committed in a0c1a9c and c5b53f1. The server starts over stdio in a test (d1eb9a2) | A Kiro session record of the Projectionist tools in use (`evidence/mcp/`). No real clip has run through them | Maintainer for sessions, implementer for tools, task T-024 |
| 7 | Did property-based testing catch issues unit tests missed? | `core/`, `evidence/pbt/`, `.kiro/specs/ghost-narrator/design.md` section 7 | In progress for the property tests, Done for the property definitions and the seed records. ADR 0014 records the exact dynamic program, but REQ-SCH-011 (P4) is not met as written, and the owner decision is open (owner item O-3) | Ten properties defined (e120a85). fast-check in `package.json` (157ef46). Seeds and the P4 counterexample in `evidence/pbt/` | A Kiro session record of a property run. P4 does not pass for every seed under the fix (ADR 0014) | Implementer, task PC-T13 and gate spike T-017, collection by T-037 |
| 8 | Which Kiro powers and integrations were used? | `apps/usher/power/`, `evidence/` | Done for the Usher Power files. Use in a session Planned | `apps/usher/power/POWER.md` and `apps/usher/power/steering/usage.md` committed in 1b6e980 | A record of a Kiro session that used the Power (task T-023 and the maintainer's records) | Implementer for Usher, maintainer for records |

## Script runs available now

All ran on 2026-11-12 at HEAD a4b5e54 with Node v22.23.4 and npm 11.4.2, exit code 0. They are script runs, not Kiro runs.

| Command | Log |
|---|---|
| `npm run style:check` | `evidence/runs/2026-11-12-style-check.md` |
| `npm run kiro:check` | `evidence/runs/2026-11-12-kiro-check.md` |
| `npm run spec:check` | `evidence/runs/2026-11-12-spec-check.md` |
| `npm run links:check` | `evidence/runs/2026-11-12-links-check.md` |
| `npm run ui:contrast` | `evidence/runs/2026-11-12-ui-contrast.md` |
| `npm run tokens:check` | `evidence/runs/2026-11-12-tokens-check.md` |
| `npm run typecheck` | `evidence/runs/2026-11-12-typecheck.md` |
| `npm test` | `evidence/runs/2026-11-12-test.md` |
| `npm run lint` | `evidence/runs/2026-11-12-lint.md` |
| `npm run format:check` | `evidence/runs/2026-11-12-format-check.md` |
| `npx vitest --run scripts/check-hooks.test.ts` | `evidence/runs/2026-11-12-hooks-parse-test.md` |
