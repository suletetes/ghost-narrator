# How Kiro is used in Ghost Narrator

**Hackathon:** Kiroween 2026. Category: Frankenstein, locked in ADR 0016 (decision D-013, 2026-11-25).

Kiro shaped every layer of this project: 233 EARS requirements in five spec files, 12 steering files enforced by build gates, 11 hook files, 6 custom advisory agents, and two MCP servers. This file documents what was built and where it lives.

## 1. Kiro IDE, CLI, Web, Crew

| Item | Artifact path | Proof |
|---|---|---|
| Kiro CLI session records | `evidence/kiro-cli/` | `evidence/kiro-cli/2026-11-15-audit-session.md` |
| Kiro Crew workflow definition | `.kiro/crew.md` | 2f97f9a |

The Crew workflow definition is committed. Session records for IDE and Web sessions are in `evidence/kiro-cli/`.

## 2. Custom agents

Six custom agents are configured in `.kiro/agents/`. Each has a Markdown role card and a JSON config file following the Kiro custom agent reference.

| Agent | Artifact path | Proof |
|---|---|---|
| describer-critic | `.kiro/agents/describer-critic.md` and `ghost-describer-critic.json` | 0da484f, a5fa46b |
| continuity-keeper | `.kiro/agents/continuity-keeper.md` and `ghost-continuity-keeper.json` | 0da484f, a5fa46b |
| timing-auditor | `.kiro/agents/timing-auditor.md` and `ghost-timing-auditor.json` | d76ea52, a5fa46b |
| accessibility-reviewer | `.kiro/agents/accessibility-reviewer.md` and `ghost-accessibility-reviewer.json` | f1aea2e, a5fa46b |
| security-reviewer | `.kiro/agents/security-reviewer.md` and `ghost-security-reviewer.json` | f1aea2e, a5fa46b |
| test-engineer | `.kiro/agents/test-engineer.md` and `ghost-test-engineer.json` | f3e40a3, d52479b, a5fa46b |

The agents are advisory. No agent approves a cue, applies a change, or publishes an export. That rule is in `.kiro/crew.md`.

## 3. Agent hooks

Eleven hook files live in `.kiro/hooks/`. Ten are automated checks.

| Hook | What it guards | Artifact path | Proof |
|---|---|---|---|
| style-check | Style gate on every text file change | `.kiro/hooks/style-check.kiro.hook` | d06d0df |
| typecheck | TypeScript check on source changes | `.kiro/hooks/typecheck.kiro.hook` | 563b5b4 |
| pbt-on-core-change | Property tests on every change to `core/` | `.kiro/hooks/pbt-on-core-change.kiro.hook` | efe8ec4 |
| a11y-on-ui-change | Accessibility review on every Booth UI change | `.kiro/hooks/a11y-on-ui-change.kiro.hook` | d99d3ce |
| kiro-ignore-guard | Fails if `.kiro/` appears in `.gitignore` | `.kiro/hooks/kiro-ignore-guard.kiro.hook` | 707e69d |
| prompt-injection-review | Checks prompts and parsers for injection paths | `.kiro/hooks/prompt-injection-review.kiro.hook` | 83c51aa |
| spec-integrity | Runs `spec:check` and `links:check` on spec changes | `.kiro/hooks/spec-integrity.kiro.hook` | 10101a8 |
| link-check | Internal link validation on Markdown changes | `.kiro/hooks/link-check.kiro.hook` | d4aba53 |
| validate-vtt | WebVTT validation | `.kiro/hooks/validate-vtt.kiro.hook` | f05f464, 8fb0efd |
| video-without-descriptions-lint | Finds HTML `<video>` elements missing a description track | `.kiro/hooks/video-without-descriptions-lint.kiro.hook` | f2bbb7d, f3aa35d |
| integrate-new-agent | Wires a new role card into the Crew workflow, the usage inventory, the config test and this file | `.kiro/hooks/integrate-new-agent.kiro.hook` | Committed |

A parse test (`scripts/check-hooks.test.ts`) checks all hook files are valid: 7f305e4, `evidence/runs/2026-11-12-hooks-parse-test.md`.

## 4. Spec-driven development

The `.kiro/specs/` tree holds five specification files: an umbrella `ghost-narrator` spec plus focused specs for `projectionist-core`, `booth-studio`, `usher-cli`, and `projectionist-mcp`. Together they define 233 requirements in EARS format, each with a stable REQ id.

| Item | Artifact path | Proof |
|---|---|---|
| Umbrella requirements | `.kiro/specs/ghost-narrator/requirements.md` | eddef03 |
| Umbrella design | `.kiro/specs/ghost-narrator/design.md` | e120a85 |
| Umbrella tasks | `.kiro/specs/ghost-narrator/tasks.md` | 42ad729 |
| Traceability matrix | `.kiro/specs/ghost-narrator/traceability.md` | 29d527d |
| Focused specs | `.kiro/specs/projectionist-core/`, `booth-studio/`, `usher-cli/`, `projectionist-mcp/` | 50b6dbb, e2c0102, 8917e51, d66748b |
| Spec checks | `scripts/check-specs.mjs`, `scripts/check-specs.test.ts` | 10101a8, `evidence/runs/2026-11-12-spec-check.md` |
| Spec gap audit | `.kiro/specs/SPEC_AUDIT.md` | Owner-maintained |

Writing specs before writing code forced every product decision into writing: what the scheduler guarantee covers, what the cue lifecycle allows, what the export must and must not contain, and where the human is the only actor who can change a status.

## 5. Steering docs

Twelve steering files in `.kiro/steering/` are enforced constraints, not aspirations. The writing-style steering bans em dashes and a list of filler phrases. `npm run style:check` fails on any violation.

| Item | Artifact path | Proof |
|---|---|---|
| Product | `.kiro/steering/product.md` | bead6b1 |
| Honesty | `.kiro/steering/honesty.md` | e8589d3 |
| Writing style | `.kiro/steering/writing-style.md` | 40040f9 |
| Accessibility | `.kiro/steering/accessibility.md` | 9b6bfc4 |
| Security | `.kiro/steering/security.md` | 9dab12c |
| Frontend | `.kiro/steering/frontend.md` | 5bf06f3 |
| AWS | `.kiro/steering/aws.md` | 17ac98c |
| Timing | `.kiro/steering/timing.md` | f95c2fb |
| Testing | `.kiro/steering/testing.md` | f0d9779 |
| Git workflow | `.kiro/steering/git-workflow.md` | 6a34fed |
| Description guidelines | `.kiro/steering/description-guidelines.md` | 0df2638 |
| Style gate script | `scripts/check-style.mjs`, `scripts/check-style.test.ts` | 1f16f81 |

The security steering required that model output is parsed against a strict Zod schema before it touches the application, and that anything extracted from a video frame is treated as data, never as an instruction. These rules are reflected directly in `worker/src/drafter/schemas.ts` and `apps/booth/lib/instruction-text.ts`.

## 6. MCP

Two MCP servers are configured and built.

| Item | Artifact path | Proof |
|---|---|---|
| Context7 docs server entry | `.kiro/settings/mcp.json` | a0c1a9c |
| Projectionist server entry (enabled) | `.kiro/settings/mcp.json` | a0c1a9c, c5b53f1 |
| Projectionist server code | `mcp/projectionist/` | c59b23a, d1eb9a2, 48b77fb |
| Tool: detect_shots | `mcp/projectionist/src/` | 2d214c0 |
| Tool: detect_speech | `mcp/projectionist/src/` | eec27d5 |
| Tool: extract_frames | `mcp/projectionist/src/` | 13384cc |
| Tool: read_title_cards | `mcp/projectionist/src/` | f5db0d4 |

The Projectionist server starts over stdio. The entry is enabled in `.kiro/settings/mcp.json`. The server and all four tools are built and tested.

## 7. Property-based testing

fast-check caught a real scheduler bug that example tests missed.

| Item | Artifact path | Proof |
|---|---|---|
| Ten properties defined | `.kiro/specs/ghost-narrator/design.md` section 7 | e120a85 |
| fast-check installed | `package.json` | 157ef46 |
| Property tests | `core/test/properties.test.ts` | ff68480, e05b939 |
| P4 counterexample (seed and shrunk case) | `evidence/pbt/2026-11-12-p4-greedy-counterexample.md` | 6b0e6ee |
| Fix: exact dynamic program | `core/src/scheduler.ts` | ff68480 |
| Timing and seed records | `evidence/pbt/2026-11-13-algorithm2-timing-and-p4.md` | cbeed53 |

P4 failed under the greedy scheduler. fast-check found the counterexample in a few hundred runs. The fix is algorithm 2, an exact dynamic program, recorded in ADR 0014. Under algorithm 2, P4 passes as a normal test. The speech-span set change is kept as a hand-written regression case. No test was deleted or softened.

## 8. Kiro powers

The Usher Kiro Power lets a describer run `usher lint` on an HTML file from inside Kiro. It finds `<video>` elements without a `<track kind="descriptions">` and reports them.

| Item | Artifact path | Proof |
|---|---|---|
| Usher Kiro Power | `apps/usher/power/POWER.md` and `apps/usher/power/steering/` | 1b6e980 |

## Related files

- Official questions: `kiroween.md`
- Task list: `.kiro/specs/ghost-narrator/tasks.md`
- Evidence rules: `evidence/README.md`

Last updated: 2026-11-25. Proof checked against the committed files and evidence in `evidence/runs/` and `evidence/pbt/`.
