# Skills log for the journey coverage review prompt

Written 2026-11-19 on branch `audit/journey-coverage-code-review`, resynced from `main` (pull was
already up to date at merge commit `80ff404`).

## Skills loaded and used while writing the prompt

| Skill | How it shaped the prompt |
|---|---|
| `@senior-prompt-engineer` | Structured the prompt into role, claim under test, context, objective, inventory, method, constraints, output format and stop condition. Kept instructions explicit and verifiable rather than aspirational. |
| `@anti-sycophancy` | Frame the user's "tests pass means 100% OK" claim as unproven. The prompt forbids "100% OK" and "looks fine" and requires evidence for every claim. |
| `@ai-security` | Added the AI boundary section: rules in system, escaped data, strict schema, coded errors, instruction-like text flagged, MITRE ATLAS mapping. |
| `@api-and-interface-design` | Added the route matrix requirements: typed input and output, one consistent error shape, validation at the edge, third-party responses untrusted. |

## Skills the prompt tells the executing agent to use

| Skill | Purpose in the review |
|---|---|
| `@code-review-and-quality` | Five axes and the Critical, Required, Optional, Nit severity labels. |
| `@security-audit` | General application security lens alongside the AI-specific lens. |
| `@accesslint-audit`, `@mobile-developer` | 320 px reflow, touch targets, keyboard and screen reader journeys. |
| `@architecture-review` | Layering and the two-writer DynamoDB invariant. |
| `@e2e-testing`, `@webapp-testing` | Journey enumeration only; the prompt forbids running them. |
| `@senior-pm` | Action inventory and user outcomes. |

## Grounding gathered from the repository

- 17 API route handlers under `apps/booth/app/api/**/route.ts`, all enumerated in the prompt.
- 9 pages under `apps/booth/app/**/page.tsx`, all enumerated in the prompt.
- 8 worker stages from `worker/src/stages.ts:4-13`.
- 21 core modules under `core/src/**`, 35 Booth library modules under `apps/booth/lib/**`.
- Four MCP tools under `mcp/projectionist/src/tools/`: `detect_shots`, `detect_speech`,
  `extract_frames`, `read_title_cards`.
- Nine existing browser assertions in `apps/booth/e2e/journeys.spec.ts`, used only as a starting
  list of journeys to trace, not as proof of coverage.
- No native mobile app and no PWA manifest were found; mobile is responsive web only.
