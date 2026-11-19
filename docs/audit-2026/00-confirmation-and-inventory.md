# Audit 2026, part 00: confirmation and inventory

Status: written on branch `audit/aggressive-audit-and-ui-spec`. Docs only. No code was changed.

Status note: the tables in this part describe the repository as it was on 2026-11-12. The repository has changed since then. `apps/booth/app` now has nine `page.tsx` files, `stitch_ghostnarrator/` holds 15 exported screen folders with `code.html` files, and `worker/`, `infra/`, `apps/usher/` and `mcp/projectionist/` hold source modules where section 4 lists placeholders. The Stitch row in section 3 and the placeholder rows in section 4 are not current.

**Citation note on removed files:** Paths under `ghost-narrator-ui/` in this part describe that 2026-11-12 state. The folder was later removed, so those paths are historical and not readable sources. The current source for visual identity is `docs/adr/0009-visual-identity.md` with the `--gn-*` tokens in `tokens.css` at the repository root. The current UI design spec is `docs/audit-2026/04-ui-design-spec.md` and parts `04a` to `04d`. `ghost-narrator-ui/STITCH_PROMPT.md` was a Stitch screen prompt pack and has no replacement in the repository; it was removed with the `stitch_ghostnarrator/` export folder.

This file proves what was cloned, what was read, what exists, and what the audit brief assumes that does not exist. Later parts rely on it.

## 1. Confirmation of clones and skills

### Repositories

| Repo | Path | HEAD commit | Remote |
|---|---|---|---|
| ghost-narrator (audited) | `/projects/sandbox/ghost-narrator` | `e48432340adc56341bb3b52a7af26816eff5417f` (main, this branch starts here) | origin, suletetes/ghost-narrator |
| caveman | `/projects/sandbox/caveman` | `3dc497a7f858c774d6e15b25e8c6120ef3a0eda8` | JuliusBrussee/caveman |
| agentic-awesome-skills | `/projects/sandbox/agentic-awesome-skills` | `8ec28ed8135553e1f1b1452d81c86f1e93107a96` | sickn33/agentic-awesome-skills |

Hashes come from `git rev-parse HEAD` in each repo. The two skill repos sit in the sandbox through a proxy remote; their upstream names are in the last column.

### Skills actually read and applied

Applying all 2860 skills in `agentic-awesome-skills/skills` is not feasible and was not done. Only skills whose `SKILL.md` was opened are listed. "Read" means the file was opened and its rules read, mostly the first 45 to 80 lines; bundled playbooks under `resources/` were not opened.

| Skill | Repo | Read | How it was applied |
|---|---|---|---|
| `caveman` | caveman | Rules section | Terse, answer-first style for chat. Persisted docs use plain prose, per its own rule that persisted output is exempt |
| `caveman-compress` | caveman | Yes | Not applied. It rewrites memory files and sends text to a model provider. No compression was run |
| `cavecrew` | caveman | Yes | Not applied. No subagent delegation was used for the read |
| `caveman-review` | caveman | Yes | Finding format borrowed: location, problem, fix. Severity words follow `docs/AUDIT.md`, not its emoji, which the style gate bans |
| `brainstorming` | agentic-awesome-skills | Opening section | Context-first rule applied: existing project state was read before any design. Its one-question dialogue was not used |
| `codebase-audit-pre-push` | agentic-awesome-skills | Opening section | Junk-file, secrets and dead-code checklist used as an audit lens. It tells the agent to fix; this task is docs only, so nothing was fixed |
| `accessibility-compliance-accessibility-audit` | agentic-awesome-skills | Yes | Rule applied: audit against a declared WCAG scope and keep untested journeys visible. Automated scans do not establish conformance |
| `wcag-audit-patterns` | agentic-awesome-skills | Yes | Same rule. The legal-compliance caution matches this repo's honesty steering |
| `ux-audit` | agentic-awesome-skills | Opening section | Nielsen heuristics used as a lens for part 03 |
| `ui-a11y` | agentic-awesome-skills | Opening section | WCAG 2.2 target-size reading (24 px minimum, 44 px preferred) matches `ghost-narrator-ui/ui.md` |
| `design-system` | agentic-awesome-skills | Opening section | Token-architecture lens for the token review |
| `stitch-ui-design` | agentic-awesome-skills | Opening section | Used to judge `STITCH_PROMPT.md`; its own caveat says export options must be confirmed from current official docs |
| `architecture-review` | agentic-awesome-skills | Opening section | Not applied. It needs the Ontoly CLI, which is not installed |

Skills that exist and were named in the brief by topic but were not opened: `frontend-design`, `ux-flow`, `ux-copy`, `ux-feedback`, `styleseed-design-review`, `stitch-loop`, `stitch-design-taste`, `ui-ux-pro-max`, `ui-ux-designer`, `deep-research`. They are not claimed as applied.

## 2. Resync result

| Check | Result |
|---|---|
| `git fetch origin` | Ran clean, no new objects reported |
| `main` HEAD | `e48432340adc56341bb3b52a7af26816eff5417f` |
| `origin/main` HEAD | `e48432340adc56341bb3b52a7af26816eff5417f` |
| Local equals remote | Yes |
| Remote-only branch | `origin/dependabot/npm_and_yarn/types/node-26.6.6` |
| Merged history | 195 commits reachable from the audit branch |
| Last merge | PR 5, eslint/js 10.0.1 dependabot bump |

## 3. Spec-to-reality mapping

The audit brief names surfaces that the repository does not contain. Each is mapped here once so later parts do not repeat the argument.

| Brief names | Reality in the repo | Evidence | Treatment in this audit |
|---|---|---|---|
| `apps/web` (staff-facing web) | Does not exist. The web surface is `apps/booth` | `ls apps` shows `booth` and `usher` only. grep for `apps/web` finds nothing | Treat `apps/booth` as the web app. Audit it against `ghost-narrator-ui/ui.md` and `.kiro/specs/booth-studio` |
| `apps/mobile` | Does not exist. No mobile app is specified | grep for `apps/mobile`, react native, expo, android, ios finds no product statement | State plainly that there is no mobile app. The mobile need is met only by the responsive layout in `ui.md` section 8 and Stitch screen S15 "Mobile review view" |
| Gonalink (logo, brand, product) | Absent | `grep -ri gonalink` over the repo, excluding `node_modules`, `.git` and `.agents`, returns no file | No Gonalink asset or rule exists to audit. The brand is Ghost Narrator, ADR 0001 and ADR 0009 |
| Stitch HTML, CSS, PNG exports | Absent | `find` for html, css, png, svg, jpg and figma files outside `node_modules` and `.git` returns only `apps/booth/app/favicon.ico`, `apps/booth/app/globals.css`, `apps/booth/app/tokens.css` and `ghost-narrator-ui/tokens.css` | The Stitch artifact is the prompt pack `ghost-narrator-ui/STITCH_PROMPT.md`. No generated screen has ever been reviewed. `REVIEW_LOG.md` is a blank template |
| Mobile surface for staff | Only responsive booth, CLI (`apps/usher`, placeholder) and MCP (`mcp/projectionist`, placeholder) | Placeholder files each hold one exported constant | Part 02 and 03 audit the responsive booth spec as the only handheld path |

### What the brief and the repo agree on

- The product is a describer studio, a CLI and an MCP server, in a TypeScript npm workspaces monorepo.
- Design tokens exist and are machine checked: `npm run ui:contrast` checks 58 pairs in both themes.
- Nothing is deployed. Every unbuilt item is labeled Planned with an owner task id.

## 4. Inventory

### Top-level folders and root files

| Path | Kind | Lines or files | State | What was extracted |
|---|---|---|---|---|
| `README.md` | Root doc | 156 | Read, lines cut at 300 characters | Claim wording, 5 sourced facts, stack, roadmap through 2026-12-03 submit, layout table with T-ids |
| `KIRO_USAGE.md` | Root doc | 145 | Structural | Kiro feature use with status per item |
| `IMPLEMENT.md` | Root doc | 162 | Structural | Paste-into-Kiro prompt for the gate work |
| `kiroween.md` | Root doc | 692 | Structural | Official hackathon rules copy |
| `CONTRIBUTING.md` | Root doc | 50 | Structural | Contribution rules |
| `CHANGELOG.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `THIRD_PARTY_NOTICES.md`, `LICENSE` | Root docs | 24, 32, 29, 13, 21 | Structural | Standard project files; font licenses in the notices |
| `package.json`, `tsconfig.base.json`, `eslint.config.mjs`, `vitest.config.ts`, `.nvmrc`, `.editorconfig`, `.prettierrc.json`, `.prettierignore`, `.stylecheckignore`, `.gitignore`, `.env.example` | Config | 11 files | Structural | Node 22, npm workspaces, scripts for every gate command |
| `package-lock.json` | Lockfile | 3515 | Not read | Generated |
| `apps/booth/` | Next.js app | 9 files | Source read in full | One static page: an `h1` and one paragraph that says the studio is Planned. Layout loads three self-hosted Fontsource fonts. `globals.css` uses only `--gn-*` tokens. `tokens.css` is a synced copy. No Tailwind, no shadcn, no routes beyond `/` |
| `apps/usher/` | CLI | 4 files | Source read in full | `src/index.ts` is 2 lines: an exported status constant set to planned |
| `core/` | Library | 5 files | Source read in full | `src/index.ts` is 95 lines of types only: Gap, ReadAloud, SpeechSpan, Cue, PlacedCue, Pause, Schedule, Shot, Project, Decision. No scheduler, codec or lifecycle |
| `worker/` | Lambda container | 4 files | Source read in full | 2 line placeholder |
| `infra/` | AWS CDK | 4 files | Source read in full | 2 line placeholder, nothing deployed |
| `mcp/projectionist/` | MCP server | 4 files | Source read in full | Names four tools in a constant: detect_shots, detect_speech, extract_frames, read_title_cards. No server |
| `scripts/` | Gate scripts and tests | 18 files | Structural | style, links, specs, contrast, tokens sync, kiro-not-ignored checks, each with a vitest file. 290 tests pass |
| `evidence/` | Run logs | 21 files | Structural | Redacted real output from 2026-11-12 runs: format, hooks parse, kiro check, links, lint, npm audit before and after, price retrieval, spec, style, test, tokens, typecheck, ui contrast |
| `published/` | Described films | 1 file | Read | README only. The folder is empty of films |
| `.github/` | Templates and CI | 8 files | Structural | Three issue templates, PR template, CODEOWNERS, dependabot, `workflows/ci.yml` (65 lines) |
| `.agents/` | Task state | n/a | Not part of the repo | Untracked planning folder, never committed |
| `docs/`, `.kiro/`, `ghost-narrator-ui/` | Specs and design | 98 files | See section 4.1 | Listed per file below |

### Observations made while reading

These are recorded here and scored in later parts.

- `.kiro/steering/git-workflow.md` says workflow files stay off `main`. `.github/workflows/ci.yml` and `.github/dependabot.yml` are both tracked on `main` (`git ls-tree -r main` lists the workflow). The steering rule and the tree disagree.
- `apps/booth` requires Tailwind v4, shadcn/ui and `@base-ui/react` in steering and README. None is installed.
- The README roadmap puts the 2026-11-13 gate as the next milestone. The checked-in evidence is dated 2026-11-12.
- `REVIEW_LOG.md` states "Nothing in this file has been reviewed". No UI review has been performed on any Stitch screen or route.
- Stitch prompt pack has 15 screens and no screen has an export on disk.
- `docs/AUDIT.md` ends at AUD-069 and lists five Open items: AUD-006, AUD-010, AUD-064, AUD-066, AUD-067.

### 4.1 Every file under `docs/`, `.kiro/` and `ghost-narrator-ui/`

Depth key: Full read means every line was read. Partial read means the file was printed with long lines cut at 200 to 350 characters, or a named range was read; the rest by headings. Structural means headings, line counts and targeted greps only; no claim is made that the whole file was read.

| Path | Lines | Depth | Extracted |
|---|---|---|---|
| `.kiro/agents/accessibility-reviewer.md` | 37 | Structural | Custom agent prompt, read-only advisor |
| `.kiro/agents/continuity-keeper.md` | 36 | Structural | Custom agent prompt, read-only advisor |
| `.kiro/agents/describer-critic.md` | 36 | Structural | Custom agent prompt, read-only advisor |
| `.kiro/agents/ghost-accessibility-reviewer.json` | 22 | Structural | Custom agent JSON (AUD-066: Kiro loading not verified) |
| `.kiro/agents/ghost-continuity-keeper.json` | 22 | Structural | Custom agent JSON (AUD-066: Kiro loading not verified) |
| `.kiro/agents/ghost-describer-critic.json` | 22 | Structural | Custom agent JSON (AUD-066: Kiro loading not verified) |
| `.kiro/agents/ghost-security-reviewer.json` | 22 | Structural | Custom agent JSON (AUD-066: Kiro loading not verified) |
| `.kiro/agents/ghost-test-engineer.json` | 22 | Structural | Custom agent JSON (AUD-066: Kiro loading not verified) |
| `.kiro/agents/ghost-timing-auditor.json` | 22 | Structural | Custom agent JSON (AUD-066: Kiro loading not verified) |
| `.kiro/agents/security-reviewer.md` | 37 | Structural | Custom agent prompt, read-only advisor |
| `.kiro/agents/test-engineer.md` | 36 | Structural | Custom agent prompt, read-only advisor |
| `.kiro/agents/timing-auditor.md` | 36 | Structural | Custom agent prompt, read-only advisor |
| `.kiro/crew.md` | 58 | Structural | Crew phases; human owns every approval |
| `.kiro/hooks/a11y-on-ui-change.kiro.hook` | 20 | Structural | Kiro hook definition |
| `.kiro/hooks/kiro-ignore-guard.kiro.hook` | 18 | Structural | Kiro hook definition |
| `.kiro/hooks/link-check.kiro.hook` | 17 | Structural | Kiro hook definition |
| `.kiro/hooks/pbt-on-core-change.kiro.hook` | 18 | Structural | Kiro hook definition |
| `.kiro/hooks/prompt-injection-review.kiro.hook` | 20 | Structural | Kiro hook definition |
| `.kiro/hooks/spec-integrity.kiro.hook` | 20 | Structural | Kiro hook definition |
| `.kiro/hooks/style-check.kiro.hook` | 22 | Structural | Kiro hook definition |
| `.kiro/hooks/typecheck.kiro.hook` | 18 | Structural | Kiro hook definition |
| `.kiro/hooks/validate-vtt.kiro.hook` | 18 | Structural | Kiro hook definition |
| `.kiro/hooks/video-without-descriptions-lint.kiro.hook` | 20 | Structural | Kiro hook definition |
| `.kiro/settings/mcp.json` | 22 | Full read | context7 enabled, projectionist disabled (Planned) |
| `.kiro/specs/booth-studio/design.md` | 112 | Full read | Route tree, API status mapping, test layers incl. Playwright e2e |
| `.kiro/specs/booth-studio/requirements.md` | 62 | Full read | 31 lines with REQ ids, 7 routes, acceptance criteria AC-LAND, ABOUT, DEMO, LIST, STU-1 to 9, EXP, AUD |
| `.kiro/specs/booth-studio/tasks.md` | 127 | Full read | Spec document |
| `.kiro/specs/ghost-narrator/IMPLEMENTATION_PROMPT.md` | 54 | Structural | Spec document |
| `.kiro/specs/ghost-narrator/compound-allowlist.json` | 9 | Structural | Spec document |
| `.kiro/specs/ghost-narrator/design.md` | 420 | Full read | Spec document |
| `.kiro/specs/ghost-narrator/requirements.md` | 493 | Full read | 192 distinct REQ ids counted by pattern |
| `.kiro/specs/ghost-narrator/tasks.md` | 322 | Full read | 26 task headings counted |
| `.kiro/specs/ghost-narrator/traceability.md` | 115 | Structural | Spec document |
| `.kiro/specs/projectionist-core/design.md` | 151 | Full read | Spec document |
| `.kiro/specs/projectionist-core/requirements.md` | 75 | Full read | Spec document |
| `.kiro/specs/projectionist-core/tasks.md` | 113 | Full read | Spec document |
| `.kiro/specs/projectionist-mcp/design.md` | 85 | Full read | Spec document |
| `.kiro/specs/projectionist-mcp/requirements.md` | 42 | Full read | Spec document |
| `.kiro/specs/projectionist-mcp/tasks.md` | 69 | Full read | Spec document |
| `.kiro/specs/usher-cli/design.md` | 68 | Full read | Spec document |
| `.kiro/specs/usher-cli/requirements.md` | 40 | Full read | Spec document |
| `.kiro/specs/usher-cli/tasks.md` | 69 | Full read | Spec document |
| `.kiro/steering/accessibility.md` | 40 | Full read | WCAG 2.2 AA target, 10 UI rules, output rules, H96 note |
| `.kiro/steering/aws.md` | 37 | Full read | Steering rules, always or fileMatch |
| `.kiro/steering/description-guidelines.md` | 41 | Full read | Steering rules, always or fileMatch |
| `.kiro/steering/frontend.md` | 34 | Full read | Stack, 8 rules, performance rules; Tailwind v4 and shadcn with base-ui required but not installed |
| `.kiro/steering/git-workflow.md` | 33 | Full read | Identity, commit rules; says workflows stay off main, yet ci.yml is on main |
| `.kiro/steering/honesty.md` | 24 | Full read | 10 honesty rules, naming risk (Ghost Captions) |
| `.kiro/steering/product.md` | 49 | Full read | Claim wording fixed, 5 non-negotiable rules, sourced facts list, no other statistics |
| `.kiro/steering/security.md` | 56 | Full read | Steering rules, always or fileMatch |
| `.kiro/steering/testing.md` | 46 | Full read | Steering rules, always or fileMatch |
| `.kiro/steering/timing.md` | 43 | Full read | Steering rules, always or fileMatch |
| `.kiro/steering/writing-style.md` | 48 | Full read | Steering rules, always or fileMatch |
| `docs/ACCESSIBILITY.md` | 45 | Full read | Project document |
| `docs/ARCHITECTURE.md` | 110 | Full read | Project document |
| `docs/AUDIT.md` | 120 | Partial read | Prior audit, AUD-001 to AUD-069 (68 table rows counted), 5 Open rows; head and tail read |
| `docs/COST.md` | 211 | Structural | Project document |
| `docs/DEMO-SCRIPT.md` | 41 | Full read | Project document |
| `docs/DEPENDENCY-OVERRIDES.md` | 8 | Structural | Project document |
| `docs/GATE-TASKS.md` | 164 | Structural | Project document |
| `docs/GATE.md` | 55 | Full read | Project document |
| `docs/KNOWN-LIMITATIONS.md` | 51 | Structural | Project document |
| `docs/PROOF-MAP.md` | 34 | Structural | Project document |
| `docs/RUNBOOK.md` | 77 | Full read | Project document |
| `docs/SECURITY-MODEL.md` | 49 | Full read | Project document |
| `docs/SUBMISSION-CHECKLIST.md` | 62 | Full read | Project document |
| `docs/TESTING.md` | 52 | Full read | Project document |
| `docs/adr/0001-keep-ghost-narrator-name.md` | 21 | Structural | Decision record |
| `docs/adr/0002-dynamodb-over-supabase.md` | 22 | Structural | Decision record |
| `docs/adr/0003-vercel-and-aws-split.md` | 21 | Structural | Decision record |
| `docs/adr/0004-lambda-container-worker.md` | 21 | Structural | Decision record |
| `docs/adr/0005-typescript-monorepo.md` | 21 | Structural | Decision record |
| `docs/adr/0006-scheduler-as-pure-functions.md` | 21 | Structural | Decision record |
| `docs/adr/0007-human-approval-required.md` | 21 | Full read | Decision record |
| `docs/adr/0008-hosting-until-judging-ends.md` | 21 | Structural | Decision record |
| `docs/adr/0009-visual-identity.md` | 31 | Full read | Visual identity decision: editing suite look, amber accent |
| `docs/adr/README.md` | 19 | Structural | Decision record |
| `docs/kiro-prompts/T-GATE-01.md` | 118 | Structural | Task packet prompt for gate task T-GATE-01 |
| `docs/kiro-prompts/T-GATE-02.md` | 113 | Structural | Task packet prompt for gate task T-GATE-02 |
| `docs/kiro-prompts/T-GATE-03.md` | 119 | Structural | Task packet prompt for gate task T-GATE-03 |
| `docs/kiro-prompts/T-GATE-04.md` | 118 | Structural | Task packet prompt for gate task T-GATE-04 |
| `docs/kiro-prompts/T-GATE-05.md` | 114 | Structural | Task packet prompt for gate task T-GATE-05 |
| `docs/kiro-prompts/T-GATE-06.md` | 125 | Structural | Task packet prompt for gate task T-GATE-06 |
| `docs/kiro-prompts/T-GATE-07.md` | 111 | Structural | Task packet prompt for gate task T-GATE-07 |
| `docs/kiro-prompts/T-GATE-08.md` | 111 | Structural | Task packet prompt for gate task T-GATE-08 |
| `docs/kiro-prompts/T-GATE-09.md` | 108 | Structural | Task packet prompt for gate task T-GATE-09 |
| `docs/kiro-prompts/T-GATE-10.md` | 111 | Structural | Task packet prompt for gate task T-GATE-10 |
| `docs/kiro-prompts/T-GATE-11.md` | 110 | Structural | Task packet prompt for gate task T-GATE-11 |
| `docs/strategy/KIROWEEN_2026_TOPIC_WIN_ANALYSIS.md` | 892 | Structural | Hackathon topic research, not product requirements |
| `docs/strategy/KIROWEEN_2026_WINNING_TOPICS.md` | 655 | Structural | Hackathon topic research, not product requirements |
| `docs/strategy/README.md` | 20 | Structural | Hackathon topic research, not product requirements |
| `docs/strategy/the-ferryman.md` | 42 | Structural | Hackathon topic research, not product requirements |
| `ghost-narrator-ui/DESIGN.md` | 255 | Full read | 12 sections, tokens, contrast record, themes; sections 1 to 2 read, rest by headings |
| `ghost-narrator-ui/REVIEW_LOG.md` | 140 | Partial read | Blank template: 15 flow rows F-01 to F-15 and responsive rows R-01 onward; zero rows reviewed; first 60 lines read |
| `ghost-narrator-ui/STITCH_PROMPT.md` | 666 | Full read | 15 screen prompts S01 to S15 (S15 is Mobile review view), master prompt, QA checklist, component mapping |
| `ghost-narrator-ui/UI_AUDIT_PROMPT.md` | 153 | Full read | Audit method for built routes or Stitch screens |
| `ghost-narrator-ui/tokens.css` | 304 | Full read | Source of truth for --gn-* tokens, dark default, light theme, reduced motion; copied to apps/booth/app/tokens.css; checked by tokens:check and ui:contrast (58 pairs) |
| `ghost-narrator-ui/ui.md` | 773 | Full read | 21 decisions UD-001 to UD-021, 9 flows, 7 routes, 4 responsive bands, 24 component specs; sections 1 to 8 read, rest by headings |

Counts extracted from the spec set: `.kiro/specs/ghost-narrator/requirements.md` holds 192 distinct REQ ids. Per-spec counts of lines that mention a REQ id: ghost-narrator 193, projectionist-core 29, booth-studio 31, projectionist-mcp 13, usher-cli 17.

## 5. Baseline check results

Run on this branch before any change, after `npm ci`.

| Command | Result |
|---|---|
| `npm ci` | Completed, `node_modules` created |
| `npm run style:check` | Passed |
| `npm run links:check` | Passed, 112 files, 189 external links not fetched |
| `npm run kiro:check` | Passed |
| `npm run spec:check` | Passed |
| `npm run tokens:check` | Passed, `apps/booth/app/tokens.css` matches the source |
| `npm run ui:contrast` | Passed, 58 pairs checked, 0 failing, 0 structural problems |
| `npm run typecheck` | Passed, no errors |
| `npm run lint` | Passed, no output |
| `npm test` | Passed, 12 test files, 290 tests |

No baseline failure was found. The external links were not fetched, so none of the 189 is verified live by this run.

## 6. Limits of this audit

- Nothing was run in a browser. `apps/booth` renders one static page and nothing else exists to run.
- No screen reader, axe or keyboard pass was performed, because there is no studio to test. Per the accessibility skills read above, that leaves every interactive journey untested, not passing.
- Files marked Structural were not read line by line. Later parts say which file they cite.
