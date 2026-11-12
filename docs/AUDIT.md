# Audit

Audit of the repository on `main` and the CI branch `chore/ci-workflow`, covering specs, steering, hooks and agents, docs, tooling, hygiene, cross-document consistency, CI and the UI design system. This is a self-review using the repository's own tooling. It is not an external audit and makes no conformance claim.

## Method

1. Read every spec, steering file, hook, agent, doc and script against the rules in the task brief and against `kiroween.md`.
2. Replace manual reading with checks that run on every change: `spec:check` (REQ and decision id integrity, task graph, lifecycle, contracts, claim wording, properties), `links:check`, `style:check`, `ui:contrast`, and Vitest suites for hooks, steering, ADRs, cost labels and the Stitch prompt pack.
3. Mutate-test the new checkers. A deliberate defect must make the check fail: renaming an npm script in a hook, changing a steering inclusion value, relabeling a COST row, renaming a link target, darkening a text token, citing an undefined REQ id, adding an em dash. Each failed as intended. The last four were re-run in the final pass.
4. Check external facts against vendor and standards pages on 2026-11-12 (sources are in `docs/COST.md` and `docs/ACCESSIBILITY.md`).
5. Fix with atomic commits. A finding is listed as fixed only when a commit exists and the relevant check was re-run afterwards. Every SHA below was confirmed with `git cat-file`.

Final run on `main` (all exit 0): `npm run lint`, `format:check`, `typecheck`, `test` (217 tests), `style:check`, `kiro:check`, `spec:check`, `links:check` (78 files, external links not fetched), `ui:contrast` (58 pairs, 0 failing).

## Severity scale

| Severity | Meaning |
|---|---|
| Blocker | Breaks a hard rule or submission eligibility, or states something false that a judge would rely on. |
| High | A real contradiction or missing control that would mislead a reader or break a promised guarantee. |
| Medium | A gap that weakens a check, a source or a document, with a clear fix. |
| Low | Cosmetic, informational or accepted risk. |

No Blocker was found. Counts: 6 High, 30 Medium, 31 Low, 13 Open (rows whose status starts with Open).

## CI commits

CI fixes live on branch `chore/ci-workflow` (PR #1), not on `main`: `2e86e3e`, `734aa16`, `7ccdd97` (merge of main), `c4417a3`, `6e7b48b`. Workflow files stay off `main` by design, so `spec:check`, `links:check` and `ui:contrast` run in CI only after that PR merges.

## Findings

Ids are renumbered AUD-nnn. The original id from the working notes is in parentheses at the start of each finding. Locations are files or areas; line numbers are as of the audit and may have moved.

| Id | Area | File:line | Finding | Evidence | Severity | Fix commit or status |
|---|---|---|---|---|---|---|
| AUD-001 | Specs | `.kiro/specs/ghost-narrator/design.md:62,386` | (R-1) First review: ADRs still described as planned although 0001 to 0008 existed. | Review issue 1, confirmed | Low | 6feb556 |
| AUD-002 | Specs | `.kiro/specs/ghost-narrator/tasks.md:4` | (R-2) First review: header said all tasks Not started. | Review issue 2, confirmed | Low | 1b60ad3 |
| AUD-003 | Docs | `docs/strategy/KIROWEEN_2026_TOPIC_WIN_ANALYSIS.md:~800-830` | (R-3) First review: unsourced per-service prices labeled "from memory". | Review issue 3, confirmed | Medium | c127062 (flagged as unverified, not to be quoted) |
| AUD-004 | Docs | `docs/COST.md` | (R-4) First review: source names without URL or date. | Review issue 4 | Medium | 9e4e06d, then ba4618e (URLs and 2026-11-12 dates) |
| AUD-005 | Hygiene | `git history` | (R-5) First review: commit count above the 25 to 45 target. | Review issue 5 | Low | Open: informational. History is not rewritten without the maintainer's say |
| AUD-006 | Hygiene | `.git/props.md` | (R-6) First review: stray files inside .git (design_head.md and design_tail.md are gone, props.md remains). Same as C-06 below. | ls .git | Low | Open: not in the tree, cannot be committed, owner may delete |
| AUD-007 | Tooling | `scripts/` | (R-7) First review: no test covered hook JSON shape or npm script names in hooks. | Review "Not tested" | Medium | 7f305e4 |
| AUD-008 | Hooks and agents | `.kiro/hooks/*.kiro.hook` | (C-01) Hook shape check against the real Kiro example (Harpita-P/Kiro-InteractionKit). All 8 hooks already match: enabled, name, description, version, when{type,patterns}, then{type askAgent,prompt}, workspaceFolderName. | Fetched real hook via gh api; new test scripts/check-hooks.test.ts passes on all 8 | Low | None needed (checked, no defect) |
| AUD-009 | Hooks and agents | `scripts/ (missing)` | (C-02) No automated test parsed hooks or mcp.json, so a drifting hook (missing script, missing steering file, bad pattern) would go unnoticed. | No test existed before | Medium | 7f305e4 (test: 38 cases; mutation check: renaming npm script in a hook made the suite fail) |
| AUD-010 | Hooks and agents | `.kiro/hooks/validate-vtt.kiro.hook, video-without-descriptions-lint.kiro.hook` | (C-03) Hooks depend on scripts that do not exist yet (validate:vtt, usher lint). | Both name and prompt say Planned with owner task ids PC-T04 and UC-T03; test enforces the Planned label | Low | Open: honest Planned labels, scripts land with PC-T04 and UC-T03 |
| AUD-011 | Hooks and agents | `.kiro/settings/mcp.json` | (C-04) mcp.json shape matches the real {mcpServers:{Name:{command,args,env,disabled,autoApprove}}}. No secrets, env values empty (names only), unbuilt projectionist server disabled. | Test 'holds no secrets' and 'keeps unbuilt servers disabled' | Low | 7f305e4 (test only) |
| AUD-012 | Hooks and agents | `.kiro/hooks/style-check.kiro.hook` | (C-05) Style hook fires on any md/ts/json/css/mjs edit including agent-made edits. It only asks the agent to run a check and does not edit files, so no loop. | Read prompt; test asserts no destructive commands | Low | Open: accepted, noisy but safe |
| AUD-013 | Hooks and agents | `.git/props.md` | (C-06) Stray untracked file inside .git (not part of the tree, cannot be committed). | ls -la .git/props.md, dated Nov 11 | Low | Open: left alone, not in the repository tree; owner may delete |
| AUD-014 | Specs | `scripts/ (missing)` | (A-01) No machine check of REQ id integrity existed. The old recipe in tasks.md was a manual grep. | tasks.md 'Verification of REQ ids' section | High | 10101a8 (spec:check, hook spec-integrity.kiro.hook, 16 tests), later extended in 32c9708, 44749c1, be41956, b08818d, 80b6802 |
| AUD-015 | Specs | `ghost-narrator-ui/ui.md:485-521, projectionist-core/design.md:156` | (A-02) Decision id collision: ui.md defined its own decision ids that reused numbers from the umbrella design, so several ids meant different things in different files. | grep of 'D-0' across repo | High | 32c9708 (ui.md local ids now UD-NNN, D-008 added to umbrella table, spec:check fails on undefined D-NNN) |
| AUD-016 | Specs | `tasks.md:102-108 (T-017)` | (A-03) T-017 (gate, Nov 13) verified with npm run test:props, a script created by PC-T13 (later), and did not depend on PC-T02. | new check 'verify script created by no dependency' | Medium | 44749c1 (T-017 depends on PC-T02, PC-T04, PC-T05, verifies with npm test -- core/test/properties.test.ts) |
| AUD-017 | Specs | `tasks.md T-020` | (A-04) T-020 lists PC-T13 in Files but did not depend on it. | same check | Medium | 44749c1 |
| AUD-018 | Specs | `tasks.md mermaid graph` | (A-05) Dependency diagram omitted 9 Depends on edges (PC-T02>T-017, PC-T13>T-020, T-010>T-023, PC-T10>T-024, T-025>T-030, T-021>T-031, T-030>T-033, T-010>T-035, T-020>T-037). | edge diff | Medium | 44749c1 (diagram completed, spec:check compares diagram with Depends on lines) |
| AUD-019 | Specs | `tasks.md T-010 Verify` | (A-06) Verify step pointed to a manual grep recipe. | text | Low | 44749c1 (now npm run spec:check) |
| AUD-020 | Specs | `design.md section 5` | (A-07) Draft to draft edit did not write a decision record, contradicting REQ-AUD-001 (every edit is audited). | table row vs REQ-AUD-001 | High | 883b933 |
| AUD-021 | Specs | `design.md section 5 / core Decision.action` | (A-08) extended to approved 'revert' had no audit action name (REQ-AUD-001 lists approve, reject, edit, extend, restore). | DecisionAction type | Medium | 883b933 (revert is the approve action on an extended cue) |
| AUD-022 | Specs | `projectionist-core/design.md:42-60` | (A-09) SchedulerInput and ExtendedSidecar used in signatures but never defined; ImageRef and DraftedCue undefined in design 3.2. | read | Medium | 883b933 and PC-T01 acceptance updated |
| AUD-023 | Specs | `requirements.md REQ-EXP-001 vs design P10` | (A-10) REQ-EXP-001 said exactly the approved cues while P10, the lifecycle and TESTING say approved or extended (extended is a separate status). | text comparison | High | 5df85b2 and 883b933 (P10 renamed in both tables) |
| AUD-024 | Specs | `docs/TESTING.md, .kiro/steering/testing.md` | (A-11) Property lists had no REQ ids; TESTING pointed at 'design.md section 7' without saying which design; steering gave a prose summary that did not follow the P1..P10 numbering. | read | Medium | 4372fbc (spec:check compares names and REQ ids to the design table) |
| AUD-025 | Specs | `package.json:5` | (A-12) Package description was a shortened pitch that dropped 'other cues, or title cards read aloud'. | spec:check claim rule | Low | 4372fbc |
| AUD-026 | Specs | `tasks.md vs traceability.md` | (A-13) 61 (task, REQ) pairs mapped in traceability.md were missing from the task REQ lines, so 12 requirements had no task naming them (PRD-007, ING-006, DRF-005..009, CRT-001..004, REV-008). | spec:check task REQ rule | Medium | a8440a9 |
| AUD-027 | Specs | `requirements.md (56 requirements)` | (A-14) 56 of 136 requirements contain more than one SHALL clause (compound obligations, many are 'X, and SHALL NOT Y'). | count by script | Medium | Open: splitting would renumber ids and every traceability row. Not done in this pass; candidate for a later cleanup. Checker only requires at least one SHALL, SHOULD or MAY. |
| AUD-028 | Specs | `tasks.md Schedule` | (A-15) Plan dates assume today is 2026-11-11 and a Nov 13 gate; static text, not machine verified. | read | Low | Open: dates are plan data, owner updates |
| AUD-029 | Steering | `.kiro/steering/frontend.md:rule 6` | (B-01) Rule said "no dashes", contradicting writing-style.md which allows hyphens. Also pointed tokens only at ui.md. | read of both files | Low | 372738a |
| AUD-030 | Steering | `.kiro/steering/aws.md` | (B-02) No S3 lifecycle, public access block, teardown or threshold label for the 25 and 50 USD alarms. | read of file; BRIEF aws rules | Medium | 372738a |
| AUD-031 | Steering | `.kiro/steering/security.md` | (B-03) No rule for MCP servers, autoApprove or hooks reading video-derived repo text. | read of file | Medium | 372738a |
| AUD-032 | Hooks and agents | `.kiro/settings/mcp.json:5` | (C-05) context7 launched with npx -y and no version, pulling latest on every start (supply chain). | npm view @upstash/context7-mcp version = 4.6.0 | Medium | 198a483 (pinned 4.6.0, test requires exact version) |
| AUD-033 | Hooks and agents | `.kiro/agents/test-engineer.md, .kiro/crew.md` | (C-06) Agent said Advisory and read-only but also "writes real tests"; crew.md said it writes tests. Contradiction with "advisory agents write only under evidence/<agent>/". | read of files | Medium | d52479b |
| AUD-034 | Hooks and agents | `.kiro/agents/security-reviewer.md` | (C-07) Output said findings JSON but artifact is a .md file. | read of file | Low | d52479b |
| AUD-035 | Steering | `scripts/ (missing)` | (B-04) No test validated steering front matter, fileMatch patterns, referenced files, claim wording, agent shape or crew links. | new scripts/check-steering.test.ts, 41 tests; mutation: inclusion changed to fileMatchX made the suite fail | Medium | 5b71eb8 |
| AUD-036 | Hooks and agents | `.kiro/hooks/*` | (C-08) Hook loop and destructive command review: all hooks are askAgent on fileEdited, none runs rm, git reset, push or force. style-check and link-check read only and ask for fixes to text, so they do not retrigger beyond a fix. Hooks cite only existing scripts (tests from FEAT-001). | scripts/check-hooks.test.ts | Low | None needed (checked, no defect) |
| AUD-037 | Docs | `README.md:28, .kiro/steering/product.md:38, requirements.md:54` | (D-01) ADA Title II is for state and local government entities, not "entities serving 50,000 people". Date 2027-04-26 correct; smaller entities 2028-04-26. | Fetched ada.gov/resources/web-rule-first-steps on 2026-11-12: April 2026 interim final rule | Medium | 519b0a7 |
| AUD-038 | Docs | `README.md:27, product.md:41, requirements.md:57, docs/ACCESSIBILITY.md:29` | (D-02) H96 claim lacked its review date and the note that polyfills exist. H96 is an advisory technique, last reviewed September 2023. | Fetched w3.org/WAI/WCAG22/Techniques/html/H96 | Low | 519b0a7 |
| AUD-039 | Docs | `README.md:29` | (D-03) EAA source was a generic "European Commission". Verified against Directive (EU) 2019/882 Art. 32(2): apply from 28 June 2025. | Fetched eur-lex CELEX:32019L0882 | Low | 519b0a7 (source link) |
| AUD-040 | Docs | `docs/COST.md figures` | (D-04) "Verified" rows had no date and no source ("date not recorded"). | read of file; brief requires Verified with source | High | ba4618e (URLs and 2026-11-12 dates; Polly 4.00 and 16.00, free tier 5M/1M, 200 USD over 6 months for accounts since 2025-07-15, Vercel Pro 20 USD, Hobby non-commercial all re-read on vendor pages) |
| AUD-041 | Docs | `docs/COST.md, design.md:362-383` | (D-05) Unsourced numbers: Budgets thresholds unlabeled in aws.md; design.md Verified rows had no pointer to sources. | read | Medium | ba4618e, 372738a |
| AUD-042 | Docs | `docs/GATE.md G4` | (D-06) Cited npm run test:props which does not exist (carry-over from FEAT-002). | package.json scripts | Medium | f425fb2 (real command, test:props labeled Planned PC-T13); test in b65c69d guards it |
| AUD-043 | Docs | `docs/SUBMISSION-CHECKLIST.md` | (D-07) Compared with kiroween.md: missing credit request deadline (2026-12-01 12:00 PM PT), new-project disclosure, license visible in About, video no third-party trademarks or copyrighted music and device footage, English, free access through judging end, bonus prize requirements (Social Blitz, Blog, Crew, Startup, Student, Ghost), Skeleton Crew two folders, login details in private form field, team size. | kiroween.md sections 4 and Submission Requirements | Medium | f51f25a |
| AUD-044 | Docs | `docs/ARCHITECTURE.md:pipeline, design.md 2.3` | (D-08) Pipeline ran the scheduler before the human review gate, implying draft cues get scheduled; contradicts REQ-PRD-003 (scheduler takes approved cues only). | read; product.md rule 1 | High | 44698be |
| AUD-045 | Docs | `docs/RUNBOOK.md` | (D-09) Judging ends 1:00 PM PT 2027-01-29 not stated; Budgets alarms only email; teardown omitted ECR, logs, OIDC. | kiroween.md section 1 | Low | d501aa6 |
| AUD-046 | Docs | `docs/strategy/README.md` | (D-10) Repo copy of TOPIC_WIN_ANALYSIS differs from ../necromancer copy only by the Unverified note at line 789 (diff confirmed; WINNING_TOPICS identical). Strategy gate allows one amber, GATE.md treats borderline as fail. | diff of both files | Low | f425fb2 (documented; repo note kept) |
| AUD-047 | Docs | `README.md:74` | (G-01) ghost-narrator-ui row said Planned T-019 although files exist. | ls | Low | 519b0a7 |
| AUD-048 | Docs | `scripts/ (missing)` | (D-11) No link or anchor checker. | n/a | Medium | 06070a0 scripts/check-links.mjs, npm run links:check, 14 tests, hook link-check d4aba53; mutation: renamed a link target made it fail |
| AUD-049 | Docs | `scripts/ (missing)` | (D-12) No test for ADR structure, cost labels, cross-doc dates and gate thresholds. | n/a | Medium | b65c69d (mutation: relabeling a COST row made it fail) |
| AUD-050 | Tooling | `scripts/check-style.mjs:~30-60` | (E-01) Look-alike dashes (U+2012, U+2015, U+2011, U+2E3A/B, U+FE58, U+FF0D) and emoji were not detected; .hook/.txt/.toml/.jsx/.cjs/.mts/.cts files were not scanned. | Read of scanText and CHECKED_EXTENSIONS; new tests fail on old code paths | Medium | 771bc3c |
| AUD-051 | Tooling | `scripts/check-style.test.ts` | (E-02) No tests for CRLF, code fences, tables, look-alike dashes, emoji. | test file read | Low | 771bc3c |
| AUD-052 | Tooling | `package.json:format:check, eslint.config.mjs` | (E-03) npm run format:check failed on 61 files (hand-aligned Markdown, local .agents state, eslint.config.mjs) so Prettier was effectively unused. | prettier --check output | Low | cce47b5 (Prettier scoped to code; Markdown is gated by style:check and links:check) |
| AUD-053 | Tooling | `apps/booth` | (G6-01) Placeholder only, no Next.js app. | npx create-next-app@latest booth --ts --app --eslint --no-tailwind --use-npm --no-git --no-src-dir --yes (needs writable XDG_CONFIG_HOME) produced Next 16.4.6 / React 19.3.0. Trimmed to one static page; npm run typecheck and next build pass. | Medium | 7755102 |
| AUD-054 | Tooling | `package.json devDependencies` | (E-04) npm audit reports 13 vulnerabilities (2 critical, 1 high) all in the dev-only vitest 2.x chain (vitest, vite, tinypool). Fix requires vitest 5, a semver-major bump. | npm audit --json | Low | Open: dev-only, test tool only; plan a vitest major bump after the hackathon scope is stable |
| AUD-055 | Tooling | `package.json:engines` | (E-05) engines is >=22 while .nvmrc pins 22; consistent, not a defect. | .nvmrc, package.json | Low | Open: informational, no change |
| AUD-056 | CI | `.github/workflows/ci.yml:15-20` | (CI-1) Actions used mutable tags @v4 | gh api release SHAs resolved | Medium | c4417a3 (branch chore/ci-workflow) |
| AUD-057 | CI | `.github/workflows/ci.yml` | (CI-2) Missing spec:check, links:check, ui:contrast, format:check, lint steps; branch lacked scripts (merged main --no-ff 7ccdd97, PR diff still only .github) | all 9 scripts exit 0 locally after npm ci | Medium | c4417a3 (branch chore/ci-workflow) |
| AUD-058 | CI | `.github/workflows/ci.yml` | (CI-3) Node hardcoded 22; now node-version-file .nvmrc | .nvmrc=22 | Low | c4417a3 (branch chore/ci-workflow) |
| AUD-059 | CI | `.github/dependabot.yml` | (CI-4) No grouping or commit prefix | js-yaml parses; prettier ok | Low | 6e7b48b (branch chore/ci-workflow) |
| AUD-060 | UI | `ghost-narrator-ui/tokens.css, DESIGN.md, ui.md` | (U-01) First identity (neon lime on charcoal, Inter and JetBrains Mono, themed vocabulary) looked machine generated and was copied in spirit from a sibling project. | Read against the AI-look audit in UI_AUDIT_PROMPT.md | Medium | dbf035d, 0c1a201, 618a741, 84153c9, fc85776 (ADR 0009), aebf532 |
| AUD-061 | UI | `scripts/ (missing)` | (U-02) No computed contrast gate for design tokens. | n/a | Medium | dbf035d (npm run ui:contrast, 58 pairs, both themes; mutation: darkening text-tertiary made it fail) |
| AUD-062 | UI | `ghost-narrator-ui/` | (U-03) No Stitch prompt pack for screens S01 to S15. | n/a | Low | 93845a1, b2aeedd (14 tests) |
| AUD-063 | UI | `apps/booth/app/globals.css` | (U-04) Booth app shell is not wired to tokens.css. | Left out of scope | Low | Open: lands with T-022 |
| AUD-064 | UI | `ghost-narrator-ui/ui.md UD-017` | (U-05) Drag to nudge is preview only because core DecisionAction and lifecycle have no manual placement. | Design deviation | Low | Open: needs a core contract change |
| AUD-065 | Docs | `README.md, CONTRIBUTING.md, .github/PULL_REQUEST_TEMPLATE.md` | (F-02) Contributor checks did not list links:check and ui:contrast. | grep of the three files | Low | 377c48c |
| AUD-066 | Hooks and agents | `.kiro/agents/*.md` | (C-09) Agents are Markdown role cards. Kiro custom agents are normally JSON under .kiro/agents. | Compared with Kiro agent format | Low | Open: documented as role cards used by Crew, see KNOWN-LIMITATIONS |
| AUD-067 | Hooks and agents | `evidence/` | (C-10) No recorded hook, agent or property-test runs exist yet. | evidence/ holds only a README | Medium | Open: Planned (T-037), nothing is claimed as run |

## Verified clean

- Hooks: all 8 parse with the real Kiro shape, point at existing scripts and steering files, contain no destructive commands, and do not retrigger themselves. Two hooks are labeled Planned until PC-T04 and UC-T03.
- `.kiro/settings/mcp.json`: no secrets, empty env values, unbuilt server disabled, context7 pinned.
- Specs: 136 requirement ids across 18 areas, unique and defined; every id appears in `traceability.md`; no weasel words; task graph has no cycles; lifecycle table equals the state diagram; design types equal `core/src/index.ts`; ten properties identical in every place that lists them; decision ids D-001 to D-008 defined once.
- Honest claim wording identical in README, ARCHITECTURE, ui.md, steering and specs. "Talks over the actors" appears only in `docs/strategy` as a refuted slogan.
- Steering: 11 files with valid inclusion front matter and existing path references. All 6 agents are advisory with an artifact path and a human checkpoint.
- Facts: WCAG 1.2.5 is AA and 1.2.7 is AAA; WHO figure; ADA Title II date 2027-04-26 and scope; EAA applies from 2025-06-28; H96 is an advisory technique; deadline 2026-12-04 2:00 PM PT; judging ends 2027-01-29. Cost figures carry a Verified or Assumption label.
- Docs: 9 ADRs have status, date, context, decision and consequences and appear in the index; G1 to G7 thresholds match the strategy scorecard; `docs/strategy` differs from the sibling `necromancer` copy only by the Unverified note, which is kept.
- Hygiene: no secrets, personal data or Windows user paths in tracked files or history patches; all commits authored and committed by `suletetes`; `.env.example` has names only; LICENSE holder, CODEOWNERS, issue template YAML, SECURITY.md and CODE_OF_CONDUCT contact details; CHANGELOG headings; LF line endings; no large binaries; `.kiro` is not gitignored.
- Tooling: `tsconfig.base.json` enables `strict`, `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`, and typecheck passes with them; lockfile committed; `.nvmrc` matches engines; `.stylecheckignore` is narrow.
- Final grep pass: no em dash, en dash or emoji outside `kiroween.md`; no TODO or FIXME markers in tracked files; old identity words (Gothic, lime, JetBrains, Inter) appear only where they describe what was replaced (ADR 0009, UD-011, the Stitch avoid list, the contrast test).

## Open items

The reader-facing list is in [`KNOWN-LIMITATIONS.md`](KNOWN-LIMITATIONS.md). Open rows in the table cover: hook noise, the stray `.git/props.md`, validators for Planned hooks, Markdown agents, 56 compound requirements, static plan dates, dev-only `npm audit` findings, the informational engines note, commit count, booth token wiring and drag to nudge.
